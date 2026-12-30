import type { Page } from "./types";

export default {
  title: "Code of conduct",
  lead: "How we expect people to treat each other in the PRESNAP community, and what happens when they don’t.",
  blocks: [
    { type: "section", title: "Our Pledge", text: "We as members, contributors, and leaders pledge to make participation in our community a harassment-free experience for everyone, regardless of age, body size, visible or invisible disability, ethnicity, sex characteristics, gender identity and expression, level of experience, education, socio-economic status, nationality, personal appearance, race, caste, color, religion, or sexual identity and orientation.\n\nWe pledge to act and interact in ways that contribute to an open, welcoming, diverse, inclusive, and healthy community." },
    { type: "section", title: "Our Standards", text: "Examples of behavior that contributes to a positive environment for our community include:" },
    {
      type: "list",
      items: [
        "Demonstrating empathy and kindness toward other people",
        "Being respectful of differing opinions, viewpoints, and experiences",
        "Giving and gracefully accepting constructive feedback",
        "Accepting responsibility and apologizing to those affected by our mistakes, and learning from the experience",
        "Focusing on what is best not just for us as individuals, but for the overall community",
      ],
    },
    { type: "text", text: "Examples of unacceptable behavior include:" },
    {
      type: "list",
      items: [
        "The use of sexualized language or imagery, and sexual attention or advances of any kind",
        "Trolling, insulting or derogatory comments, and personal or political attacks",
        "Public or private harassment",
        "Publishing others’ private information, such as a physical or email address, without their explicit permission",
        "Other conduct which could reasonably be considered inappropriate in a professional setting",
      ],
    },
    { type: "section", title: "Enforcement Responsibilities", text: "Community leaders are responsible for clarifying and enforcing our standards of acceptable behavior and will take appropriate and fair corrective action in response to any behavior that they deem inappropriate, threatening, offensive, or harmful.\n\nCommunity leaders have the right and responsibility to remove, edit, or reject comments, commits, code, wiki edits, issues, and other contributions that are not aligned to this Code of Conduct, and will communicate reasons for moderation decisions when appropriate." },
    { type: "section", title: "Scope", text: "This Code of Conduct applies within all community spaces, and also applies when an individual is officially representing the community in public spaces. Examples of representing our community include using an official e-mail address, posting via an official social media account, or acting as an appointed representative at an online or offline event." },
    { type: "section", title: "Enforcement", text: "Instances of abusive, harassing, or otherwise unacceptable behavior may be reported to the community leaders responsible for enforcement at [support@presnap.dev]. All complaints will be reviewed and investigated promptly and fairly.\n\nAll community leaders are obligated to respect the privacy and security of the reporter of any incident." },
    { type: "section", title: "Enforcement Guidelines", text: "Community leaders will follow these Community Impact Guidelines in determining the consequences for any action they deem in violation of this Code of Conduct:" },
    { type: "section", title: "1. Correction", text: "Community Impact: Use of inappropriate language or other behavior deemed unprofessional or unwelcome in the community.\n\nConsequence: A private, written warning from community leaders, providing clarity around the nature of the violation and an explanation of why the behavior was inappropriate. A public apology may be requested." },
    { type: "section", title: "2. Warning", text: "Community Impact: A violation through a single incident or series of actions.\n\nConsequence: A warning with consequences for continued behavior. No interaction with the people involved, including unsolicited interaction with those enforcing the Code of Conduct, for a specified period of time. This includes avoiding interactions in community spaces as well as external channels like social media. Violating these terms may lead to a temporary or permanent ban." },
    { type: "section", title: "3. Temporary Ban", text: "Community Impact: A serious violation of community standards, including sustained inappropriate behavior.\n\nConsequence: A temporary ban from any sort of interaction or public communication with the community for a specified period of time. No public or private interaction with the people involved, including unsolicited interaction with those enforcing the Code of Conduct, is allowed during this period. Violating these terms may lead to a permanent ban." },
    { type: "section", title: "4. Permanent Ban", text: "Community Impact: Demonstrating a pattern of violation of community standards, including sustained inappropriate behavior, harassment of an individual, or aggression toward or disparagement of classes of individuals.\n\nConsequence: A permanent ban from any sort of public interaction within the community." },
    { type: "section", title: "Attribution", text: "This Code of Conduct is adapted from the [Contributor Covenant], version 2.1, available at [contributor-covenant.org].\n\nCommunity Impact Guidelines were inspired by [Mozilla’s code of conduct enforcement ladder].\n\nFor answers to common questions about this code of conduct, see the FAQ at [contributor-covenant.org/faq]. Translations are available at [contributor-covenant.org/translations]." },
  ],
} satisfies Page;
