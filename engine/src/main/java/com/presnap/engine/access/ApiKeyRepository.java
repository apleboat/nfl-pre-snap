package com.presnap.engine.access;

import java.util.Optional;
import java.util.OptionalInt;
import java.util.function.Supplier;

import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/** The only class that writes to the database. */
@Repository
@Profile("!fixture")
public class ApiKeyRepository {
    private final JdbcClient jdbc;
    private final TransactionTemplate transaction;

    ApiKeyRepository(JdbcClient jdbc, PlatformTransactionManager transactions) {
        this.jdbc = jdbc;
        this.transaction = new TransactionTemplate(transactions);
    }

    public Optional<ApiKey> findActive(String hash) {
        return jdbc.sql("""
                SELECT id, plan, per_minute_limit, monthly_limit FROM public.api_keys
                WHERE key_hash = :hash AND active
                """).param("hash", hash).query(ApiKey.class).optional();
    }

    /** False when the email already has an active starter key. The unique index decides, so two requests can't both win. */
    boolean addStarter(String prefix, String hash, String email, int perMinute, int monthly) {
        return write(() -> jdbc.sql("""
                INSERT INTO public.api_keys (key_prefix, key_hash, owner_email, plan, per_minute_limit, monthly_limit)
                VALUES (:prefix, :hash, :email, 'starter', :perMinute, :monthly)
                ON CONFLICT (owner_email) WHERE active AND plan = 'starter' DO NOTHING
                """).param("prefix", prefix).param("hash", hash).param("email", email)
                .param("perMinute", perMinute).param("monthly", monthly).update()) == 1;
    }

    public int used(long keyId, String month) {
        return jdbc.sql("""
                SELECT request_count FROM public.api_key_monthly_usage WHERE api_key_id = :id AND year_month = :month
                """).param("id", keyId).param("month", month).query(Integer.class).optional().orElse(0);
    }

    /**
     * Counts one request and returns the new total, or nothing when the limit is already reached.
     * Checking and adding in one statement stops parallel requests from slipping past the limit.
     */
    public OptionalInt use(long keyId, String month, int limit) {
        return write(() -> jdbc.sql("""
                INSERT INTO public.api_key_monthly_usage AS usage (api_key_id, year_month, request_count)
                VALUES (:id, :month, 1)
                ON CONFLICT (api_key_id, year_month) DO UPDATE SET request_count = usage.request_count + 1
                WHERE usage.request_count < :limit
                RETURNING request_count
                """).param("id", keyId).param("month", month).param("limit", limit)
                .query(Integer.class).optional().map(OptionalInt::of).orElse(OptionalInt.empty()));
    }

    /** The deployed account is read-only unless a transaction asks to write. */
    private <T> T write(Supplier<T> work) {
        return transaction.execute(status -> {
            jdbc.sql("SET TRANSACTION READ WRITE").update();
            return work.get();
        });
    }
}
