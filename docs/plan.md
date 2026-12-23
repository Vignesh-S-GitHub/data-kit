# DATAKIT Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal** Ship the ten approved browser tools on GitHub Pages.
**Architecture** Vite React TypeScript with a shared responsive editor, lazy React modules kept mounted while tabs are open, hash links, local preferences only. No server or analytics.

- [x] Build the toolbox, DK symbol, tab history, sidebar, themes and keyboard navigation in src/App.tsx. Check narrow screens and direct URLs.
- [x] Test then implement text diff, regex, text transforms and schema comparison in src/Text.tsx. Include invalid regex and timeout handling.
- [x] Test then implement SQL formatting, IN lists, JSON and data conversion in src/Data.tsx. Check escaping and round trips.
- [x] Test then implement timezone, duration and cron previews in src/Time.tsx. Check date rollover and invalid schedules.
- [x] Typecheck, test, audit and inspect production screenshots against approved mockups. Verify all tools open and settings persist.
- [x] Publish main to GitHub and verify Pages assets under /data-kit/.


