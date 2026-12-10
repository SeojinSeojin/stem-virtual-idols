# UNDER PRESSURE scientific accuracy

Pressure, temperature and volume in the apparatus are computed equilibrium quantities. The
gauge uses `P/P₀ = (n/n₀)(T/T₀)/(V/V₀)` with an absolute pressure baseline. The marker sample
supplies motion and collision cues. The values below are ratios extracted from the actual
renderer state. The diagram shows a representative sample of a single ideal gas.

| Cue | What the model shows |
| --- | --- |
| Boyle, 12.88–16.14 s | Sealed 24-marker sample, constant absolute temperature, half chamber height at the same cross-section and two times absolute pressure. The piston stroke and short wall-hit highlights show compression. |
| Charles, 16.14–19.48 s | Unlatched loaded piston. The same 24 markers go from 300 K to 600 K, with volume doubling and absolute pressure fixed. |
| Pressure law, 19.48–22.90 s | The latch holds piston height. At fixed volume and count the same temperature doubling gives two times absolute pressure. |
| Avogadro, 22.90–26.70 s | Marker count increases from 24 to 48. Volume doubles in lockstep, preserving number density at fixed absolute pressure and temperature. The moving crystal marks the incoming sample. |
| Kinetic theory, 26.70–28.93 s | Independently Gaussian velocity components, reflected tracks, and a common √2 speed factor once temperature doubles. The displayed formula gives the ensemble mean translational energy. |
| Heat, work and internal energy, 28.93–35.22 s | Heat enters a fixed-mass, single-phase gas at constant P with constant cₚ. The piston lifts its load, giving W = PΔV for constant opposing absolute pressure. For the monatomic ideal-gas example, 5 energy units of heat in and 2 of work out leave a gain of 3. |
| Isothermal, 35.22–37.30 s | Temperature is fixed while the piston expands. The ideal gas holds internal energy constant, and heat input balances boundary work. |
| Isochoric, 37.30–38.76 s | The latch fixes chamber volume, so boundary work is zero while heating raises internal energy. |
| Adiabatic, 38.76–41.90 s | Insulation blocks heat. After 40.28 s the gas expands against a load, giving W > 0, ΔU < 0 and a temperature drop. The monatomic quasistatic model uses TV^(2/3) = constant and ends at 1.8V₀ and approximately 0.676T₀. |

The moving-wall scenes interpolate quasistatic equilibrium states and reuse particle
identities. They visualize a temperature-scaled ensemble and swept boundary crossings in the
illustration. They do not resolve molecule–molecule collisions or integrate moving-wall
momentum and heat exchange. The instrument dial is relative and the Boyle/Charles plot axes
are qualitative. The animated thermal trails encode direction. The energy balance is carried
by the explicit numbers and sign convention.

References: [OpenStax Ideal Gas Law](https://openstax.org/books/college-physics-2e/pages/13-3-the-ideal-gas-law),
[OpenStax Heat Capacities](https://openstax.org/books/university-physics-volume-2/pages/3-5-heat-capacities-of-an-ideal-gas),
[OpenStax First Law](https://openstax.org/books/university-physics-volume-2/pages/3-3-first-law-of-thermodynamics),
[OpenStax Adiabatic Processes](https://openstax.org/books/university-physics-volume-2/pages/3-6-adiabatic-processes-for-an-ideal-gas).
