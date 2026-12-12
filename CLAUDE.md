# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Vue 3 + Vite storefront for locomobile.co. Backend is the sibling repo `../locomobile.co-api` (Flask: Printify catalog, Stripe checkout).

Workflow rules shared with the API repo — discovery, safe local runs, cross-repo ordering, verification gates, guardrails, approvals, commits — live in the parent directory:

@../AGENTIC_WORKFLOW.md

## Commands

```bash
npm install
npm run dev     # http://localhost:5173 — see AGENTIC_WORKFLOW.md §3 before running against the API
npm run build   # the only verification gate; no test runner or linter is installed
```
