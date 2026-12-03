# Floating-point reproducibility

**What varies.** `np.linalg.norm` on a vector calls OpenBLAS `dnrm2`. OpenBLAS picks its kernel from the host CPU (SkylakeX, Haswell, Zen, …), and the kernels differ in the last ulp. The Python engine uses `norm` in `gravity_accel` and the diagnostics, so its output depends on the CPU at roundoff level.

**How large.**
- Measured on the conformance runs: up to 6.2 × 10⁻¹³ relative in position after 55,536 steps.
- The drift statistic of angular momentum changes by up to 43 % relative, since it is roundoff (ADR-0003 §4a).
- No scientific gate comes close. The registered v0.1.1 results pass on every kernel, and they are kept as recorded (`v0.1.1-results.json`, AVX-512 host).

**What is pinned, and where.** Only fixture generation is pinned, because fixtures are compared byte for byte:
- `scripts/generate_fixtures.py` requires `OPENBLAS_CORETYPE=Haswell` and `numpy==2.5.5` on x86-64, and records both in each fixture.
- CI regenerates under the same pin and fails on any difference.

**What is not restricted.**
- Tests, validation runs, the engine and the web app run on any platform, Apple Silicon included. NumPy uses Accelerate there, so values can differ at roundoff level; every gate still applies unchanged.
- To regenerate fixtures from a Mac, let CI do it or use an x86-64 container.

**Browser engine.** The TS engine computes |r| as `Math.sqrt(x*x + y*y)`. That expression is correctly rounded, so it is CPU-independent. Its conformance against the Python fixtures uses the ADR-0003 tolerances.

## Addendum 2026-12-03: `reference_mp.py` hold-out fixture differs on Apple Silicon

**Observation.** Running `scripts/reference_mp.py` on an Apple Silicon Mac does not reproduce `fixtures/v1/domain/conics-holdout.json` byte for byte. First seen 2026-12-01; reproduced 2026-12-03 into a scratch directory (`--out`), on a branch of `main` at 0a9b690 that changes no physics, script or fixture.

**Environment.** Apple M3 Pro, arm64, macOS 26.6.2, Python 3.12.16, mpmath 1.3.0, NumPy 2.5.5.

**Extent.**
- The other seven files the script writes (`reference/{V0,P1,E1,X1,I1,P2}.json` and `domain/conics.json`) are byte-identical to the committed ones.
- In the hold-out file, 27 of 465 values differ, all in one case of nine: "800 km, 120 deg, gamma 20 deg, k=1.413" (e ≈ 0.997, near escape).

| Group | Values differing | Largest relative difference |
| --- | --- | --- |
| inputs | 1 (`v0[1]`, 2 ulp) | 2.5 × 10⁻¹⁶ |
| scalars | 5 | 1.3 × 10⁻¹⁴ (period) |
| states | 21 | 6.5 × 10⁻¹³ (a velocity component at the last time) |

**Cause, as far as established.** Recomputing every hold-out case on the same Mac from the **committed** inputs reproduces all 345 scalar and state values exactly. The 50-digit computation therefore agrees with the committed results; the difference enters when `_start` builds `v0` in float64, and the near-escape orbit amplifies it. Which float64 operation differs (platform `libm` or expression evaluation) was **not** determined.

**Gates.** `tests/test_conic_domain.py` passes (71 tests) with the committed file and also with the Mac-generated one substituted in a scratch clone, against the unchanged tolerance in `conic-domain-tolerance.md`.

**Known limitations.**
- `reference_mp.py` has no architecture guard (`generate_fixtures.py` does), so a local run on a Mac rewrites this fixture. Do not commit it: restore the committed bytes. CI's "Fixtures fresh" job (x86-64) is the authority.
- The TS domain tests were not run against the Mac-generated file, and that case's error as a fraction of tolerance was not re-measured.
- Only this one Mac was observed.

No fixture, script or tolerance was changed.
