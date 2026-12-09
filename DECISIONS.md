# Decisions log (one line each)
- Project lives in /home/user/genesis-engine; local git repo on `main` (no remote was provided).
- Deps: three only; dev: vite, typescript, vitest, @types/three. Playwright uses the preinstalled global copy (not a dependency).
- Simulation runs in a Web Worker (PM step ~30-60 ms in JS); renderer runs independently at display rate and shows the latest snapshot.
- Code units: comoving box L=1 (shown as 100 Mpc/h), time variable a, H0=1; eqs dx/da = p/(a^3 E), dp/da = -grad(phi)/(a^2 E), lap(phi)=1.5*Om*delta.
- Particles: 60^3 = 216,000 on a lattice (closest "nice" cube to 200k), forces on 64^3 mesh with CIC deposit/interpolation.
- FFT: hand-written radix-2 complex 3D FFT in Float64 (no dependency); finite-difference gradient so momentum is conserved by construction.
- Initial conditions: Zel'dovich approximation from BBKS-shaped P(k) normalised to sigma8 at a=1, started at a=0.02 (z=49).
