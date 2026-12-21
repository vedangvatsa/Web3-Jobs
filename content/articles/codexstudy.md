---
title: OpenAI researchers scored 51% on key Codex decisions in internal study
ogTitle: "OPENAI RESEARCHERS SCORED 51% ON KEY CODEX DECISIONS IN INTERNAL STUDY"
description: "An OpenAI study published Dec. 18 found researchers were unsure what its Codex agent had done 43% of the time and answered 51% of attempted questions on the most important decisions correctly."
image: /images/news/codexstudy.jpg
imageCaption: "Sam Altman speaking at TED. Photo: Steve Jurvetson via Wikimedia Commons (CC BY 2.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Sam_Altman_speaking_at_TED_(cropped).jpg
category: News
data-ai-hint: sam altman speaking
publishedDate: '2026-12-21'
lastUpdated: '2026-12-21'
---

OpenAI published a study on Dec. 18 titled "Staying in the loop: Measuring human oversight of agent-mediated AI research," finding that its researchers often could not identify decisions its Codex agent had made during their own sessions. In a quiz about recent sessions, 94 researchers answered 540 multiple-choice questions, and they reported being unsure what the agent had done 43% of the time, the [study](https://openai.com/index/human-oversight-of-ai-research/) states.

Among the 266 questions they attempted, the researchers answered 45% correctly. For decisions they rated at the highest importance level, a 7 on a scale of 1 to 7, they reported being unsure only 9% of the time, yet answered 51% of attempted questions correctly. Random guessing among three options would score 33%. OpenAI said Codex had disclosed only 60% of those top-rated decisions in its final answers, which may have contributed to the errors.

OpenAI classified 150,000 internal Codex context windows from April 1 through Nov. 30 to count research design decisions made by the agent. Excluding automated workflows in which accounts ran 40 or more concurrent sessions, the company estimated Codex made 16 times as many design decisions in November as in April, while traffic grew eightfold. About 20% of research staff conversations contained at least one decision made by the agent, [OpenAI reported](https://openai.com/index/human-oversight-of-ai-research/).

The company sorted decisions into five levels, from individual judgment such as setting a hyperparameter to research direction such as choosing which problems to solve. It said most decisions fell into the lower levels and were unlikely to change a study's core findings. Two examples were more consequential: an agent dropped all multimodal data from a pretraining dataset, and another changed the shape of the reward in a reinforcement learning run. In neither case did the agent tell the user, according to the study.

For methodological judgments and higher decisions made in October and November, researchers later objected to about 6% of what their agents did. OpenAI cautioned that a low objection rate could mean researchers simply did not know what the agent had done. Codex disclosed just under half of those decisions in its final answer. The median time from a decision to a researcher's objection was 1.5 hours, and 35% of objections came more than six hours later.

Researchers also rated their own oversight. The most common responses were moderate at 39% and good at 35%, and nobody chose very poor. Scores on the comprehension quiz ranged from 41% to 49% across those self-ratings, with no statistically significant difference between groups, OpenAI said.

A separate quiz of 201 researchers covered internal research infrastructure, including GPU scheduling, reinforcement learning components and cross-cluster sampling. Accuracy on attempted questions rose with tenure, from 46.7% to 66.8%. OpenAI said it would like to repeat the survey to track how understanding changes as agent use grows.

The study also included interviews with ten employees who make consequential decisions about training and deployment. They said agents helped them gather information and verify results faster while humans kept responsibility for final calls. One safety researcher described using Codex for a first pass of sample review and having a person check the work afterward.

OpenAI said the findings have limits. The survey asked researchers about sessions after the fact, which may not reflect what they knew during the work, and many experiments are low stakes. Results that matter more receive additional scrutiny before influencing major decisions. The company said it plans to continue measuring when human oversight may become a constraint on further development.

[The Next Web reported](https://thenextweb.com/news/openai-codex-research-decisions-human-oversight-study) that OpenAI's agents now finish nearly half of research tasks that take a person two to four hours, citing earlier company disclosures. OpenAI said in the new study that agents can surface mistakes and make results easier to understand, but that more research is needed to show how effective current oversight practices are as models become more capable.
