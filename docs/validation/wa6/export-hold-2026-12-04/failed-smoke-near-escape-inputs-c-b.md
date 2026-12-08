# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: smoke.spec.ts >> near-escape inputs compute, and a failed input never passes the old run off as new (Batch B)
- Location: e2e/smoke.spec.ts:149:1

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.click: Test timeout of 30000ms exceeded.
Call log:
  - waiting for getByRole('button', { name: /Scenario$/ })

```

# Page snapshot

```yaml
- main [ref=e3]:
  - link "Skip to controls" [ref=e4] [cursor=pointer]:
    - /url: "#controls"
  - 'application "Orbit view: bound orbit, completed, 55,537 computed samples. Arrow keys turn the view; plus and minus zoom." [ref=e5]'
  - generic [aria-hidden]:
    - generic:
      - generic: Spacecraft
      - generic: · not to scale
    - generic: x
    - generic: "y"
    - generic: 2,000 km at Earth’s distance
  - generic [ref=e7]:
    - heading "ORBITAL" [level=1] [ref=e13]
