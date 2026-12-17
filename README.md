# Differential Amplifier Virtual Lab

**An interactive B.Sc. Physics electronics practical by Nabin Pandey**

I am studying Physics at Tri-Chandra Multiple Campus, Tribhuvan University, Nepal. During my fourth-year electronics practical, I worked with a BC547 differential amplifier, a dual DC supply and a CRO. We used a 741 inverting circuit in place of the centre-tapped transformer to generate opposite-phase signals. I wanted to make the practical easier to understand by connecting the circuit theory with the traces we actually see on an oscilloscope.

This is my attempt to turn that experiment into a small virtual lab. Rather than giving a fixed CMRR value, the app lets anyone change the signal, component values and probe positions, then see how the predicted voltages and gain change.

## Open the virtual lab

Open **index.html** in a modern browser. No installation, account, server, CDN, or API key is needed. If GitHub Pages is enabled, the site is also available from the repository's Pages deployment.

For local development:

```sh
git clone https://github.com/nabinpandey16/differential-amplifier-virtual-lab.git
cd differential-amplifier-virtual-lab
python -m http.server 8000
```

Open http://localhost:8000 in a browser.

## What you can explore

- Differential, common-mode, and single-ended input configurations.
- BJT pair: independent collector and input resistors, shared emitter resistor, transistor beta and reference VBE mismatch, and temperature-dependent thermal voltage.
- Independent positive/negative supply settings; generator switching, frequency, amplitude, DC offset, sine/square/triangle waveforms.
- 741-style inverter: feedback/input resistors, supply, nominal gain-bandwidth and slew rate, or an ideal comparison.
- Dual-channel CRO: click circuit nodes (Shift-click for CH2), choose probe nodes, 1×/10×, V/div, time/div, AC/DC/GND, vertical position, DUAL/ADD, CH2 inversion, autoscale and freeze.
- Live DC operating point, simulated AC readings, small-signal differential and common gain, CMRR in linear units and dB.
- Record readings from different configurations, calculate a finite-amplitude CMRR from a matched-condition DI and CM trace pair, inspect CRO small-division calibration, export observation CSV and waveform CSV, save a screenshot of the **simulated** trace.

## How to do the practical

1. Select a circuit preset. The lab notebook setup used ±12 V, 10 kΩ collectors and emitter, and 1 kΩ input resistors. The supplied manual's Experiment 12 schematic (printed pp. 44–48) lists an 8.2 kΩ emitter resistor; its procedure instead begins at +10 V and −9 V. I provided separate presets for both versions, rather than treating them as one circuit.
2. Look at the DC bias table at zero input. Adjust supply or resistor values until both transistors have a reasonable active-region bias.
3. Select differential mode and verify the inverter's input and output using the CRO. The target with Rin = Rf is unity magnitude and 180° phase reversal.
4. Probe the collectors. Use ADD + CH2 INVERT, with equal effective sensitivity (V/div × probe attenuation), to measure the actual voltage difference. The math action reproduces analog ADD, which sums deflections if the scales differ.
5. Record a simulated reading, select common mode using the same circuit, and record again. Compare the common response, differential response and theoretical local CMRR.
6. Try the matched and mismatch presets; alter RC2 or VBE2. Increase input until nonlinear clipping appears. This is why an attractive waveform alone does not guarantee a valid small-signal gain.

## Theory implemented

Let Vd = Vi1 − Vi2, VCM = (Vi1 + Vi2)/2 and V12 = Vo1 − Vo2.

- Differential gain: ADM = V12 / Vd.
- Common-mode gain: ACM = V12 / VCM.
- CMRR = |ADM / ACM|; CMRR(dB) = 20 log10(CMRR).
- 741 inverter: ideal closed-loop gain = −Rf/Rin.

### Numerical model

The quasi-static pair is solved at each of 512 evenly spaced samples per period. With thermal voltage VT = 25.85 mV × (T + 273.15)/298.15, the active branch solves

```text
I_C = I_ref exp((V_terminal − I_C R_B/beta − V_E − V_BE_ref)/VT)
I_ref = 0.5 mA
V_B = V_terminal − I_C R_B/beta
I_E = I_C (1 + 1/beta)
I_E1 + I_E2 = (V_E + |V_EE|)/R_E
V_C = V_CC − I_C R_C
```

The monotonic log-current equation is solved with bracketed Newton iteration and the shared emitter voltage by bisection. A simple current cap based on VCE(sat) = 0.2 V approximates collector clipping; current below 1 µA is flagged as cutoff. This is a pedagogical approximation, not a full BJT saturation model. The 741 is an approximate first-order low-pass stage with bandwidth GBW/(1 + Rf/Rin), rail headroom and a slew-rate limiter. Nominal teaching presets (1 MHz GBW and 0.5 V/µs for the 741, for example) are illustrative, not guaranteed device specifications.

The headline gains are **source-terminal-referred infinitesimal derivatives** from central differences about zero source input, using ideal opposite or common excitation, independent of the selected scope display or large-signal waveform. The DC table uses zero source input. The AC table uses actual modeled base-node Vpp values to match the manual; those ratios may differ due to base resistor voltage drops, inverter phase/amplitude error, mismatch and clipping. Single-ended excitation contains both modes, so the app does not call its ratio a pure-mode gain. V12 is always computed sample-by-sample, not by subtracting separate peak-to-peak magnitudes. Exact modeled common cancellation is displayed as infinite CMRR, not as an instrument measurement.

### Limitations

All numerical results and CRO traces here are **theoretical simulated values**, not my measured laboratory results. The model does not include full device SPICE parameters, parasitic capacitance, base saturation physics, realistic noise, instrument loading, offset drift, or VBE temperature variation. AC coupling subtracts the periodic mean, rather than modeling a real CRO high-pass network. Transistor model selections are nominal beta presets; they do not represent verified datasheet ranges. The virtual lab is for understanding the physics, not for certifying real component performance or replacing a laboratory measurement. At extremely wide timebases the rendered display can alias; shorten time/div.

## Tools I used and how I created it

I used the physical relationships in our B.Sc. fourth-year laboratory manual and my experience with the practical to design the experiment. The web application uses plain **HTML, CSS and JavaScript**. SVG draws the live circuit; Canvas renders the CRO waveforms. I used numerical modeling to compute the transistor operating points and validate basic physical limits (symmetry, common-mode cancellation, KCL, inverter gain, clipping, and convergence). I used **ChatGPT as an AI coding, design and debugging assistant** to translate my experimental setup into the simulation, develop the interface and model, write tests and organize the documentation. I remain responsible for checking the physics and the interpretation; the AI-assisted code is not a substitute for real measurements.

## Reproducibility

- `index.html` – interface and theoretical explanation
- `styles.css` – responsive design
- `model.js` – numerical physics, waveform generator and op-amp model
- `app.js` – interaction, CRO renderer, diagram, tables, CSV and PNG downloads
- `tests.js` – physics regression checks

Run the model tests with Node.js (v24 used in development):

```sh
node tests.js
```

No random noise is added, so a run with the same parameters is deterministic. Observation CSV records the current parameters alongside the theoretical readings. Waveform CSV contains time and voltage values for one simulated period. The manual and laboratory photographs are referenced but not redistributed in this public repository.

## Reference

- B.Sc. fourth-year Physics practical manual, electronics section, Experiment No. 12, printed pp. 44–48 (supplied for this project). My notebook labels the practical Experiment 11.
- Original lab setup and discussion: BC547 pair, ±12 V and 741 inverter replacement.

---

**Nabin Pandey** · B.Sc. Physics student · Tri-Chandra Multiple Campus, Tribhuvan University
