# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: smoke.spec.ts >> rapid inputs: the last input wins and every run is timed (WA-F3, WA-N2)
- Location: e2e/smoke.spec.ts:96:1

# Error details

```
Error: expect(received).toBeLessThan(expected)

Expected: < 1000
Received:   1527.6
```

# Page snapshot

```yaml
- main [ref=e3]:
  - link "Skip to controls" [ref=e4] [cursor=pointer]:
    - /url: "#controls"
  - 'application "Orbit view: bound orbit, completed, 61,794 computed samples. Arrow keys turn the view; plus and minus zoom." [ref=e5]'
  - generic [aria-hidden]:
    - generic:
      - generic: Spacecraft
      - generic: · not to scale
    - generic: x
    - generic: "y"
    - generic: 2,000 km at Earth’s distance
  - generic [ref=e7]:
    - heading "ORBITAL" [level=1] [ref=e13]
    - radiogroup "Interface mode" [ref=e14]:
      - radio "Explore" [checked] [ref=e15] [cursor=pointer]
      - radio "Analyze" [ref=e16] [cursor=pointer]
    - navigation "Site" [ref=e17]:
