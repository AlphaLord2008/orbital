---
name: orbital-arch-review
description: Check a proposed ORBITAL change or diff against the ADRs and requirements, and decide whether an ADR or ADR revision is needed or a dependency is justified. Use before work on an ADR-governed surface (engine contract or fixtures, frame/units, scene/display fidelity, hosting/deploy, frontend stack, evidence tiers) or before adding any dependency.
argument-hint: "<change description, branch, or PR number>"
context: fork
agent: orbital-architect
---

Review this proposed ORBITAL change for architectural conformance: $ARGUMENTS

If it names a branch or PR, read the diff (`git diff origin/main...<branch>` or `gh pr diff <n>`). Otherwise, review the description against the current code.

Follow your agent procedure. Return the verdict, the applicable constraints (with ADR sections), the risks, any draft ADR text marked "proposed, awaiting owner approval", and open questions. Do not edit files.
