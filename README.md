# Baleshwar S

**Electronics student. Embedded, IoT or VLSI? Still routing.**

This is the source for my portfolio: **https://baleshwarece-jpg.github.io/Baleshwar_Singh/**

I'm in second-year ECE at Dayananda Sagar College of Engineering, Bangalore, and Avionics Lead at Team Cygnus.

## What's on the site

- **IC VISION:** a bench tester that checks whether a chip is genuine, faulty or mislabelled. Turn it in 3D, lift the lid and look at the PCB. 1st runner-up at Sensors Enclave 4.0, BMSCE. Built with Aaryaman Singh (PCB, firmware, dashboard and CAD lead), Wamika and Daksh.
- **Flight filter:** my CanSat Extended Kalman Filter, ported from MATLAB and running live in the browser. Change the sensor noise and launch again.
- **Thirty boards:** one PCB a day for 30 days in KiCad. 29 are 3D models built from the layout files, and you can turn them over or hide the parts.
- **Major projects:** a smart posture vest, a privacy-first AIOps platform, a 1:10 autonomous vehicle, an AI quality inspector and OptiScan.

## How it's built

Plain HTML, CSS and JavaScript with [three.js](https://threejs.org). There is no build step.

| File | What it does |
|---|---|
| `index.html` | Page content |
| `style.css` | Layout and colours |
| `app.js` | Project lists, Kalman filter, board gallery |
| `scene3d.js` | Turns KiCad geometry into 3D boards |
| `boards.js` | Geometry for the 30 daily boards |
| `icvision.js` | IC VISION boards and enclosure |

## Run it locally

```
python -m http.server 8000
```

Then open http://localhost:8000. You need an internet connection, because three.js and the font load from the web.

## Source repositories

- [30-day PCB challenge](https://github.com/baleshwarece-jpg/PCB_PROJECTS)
- [CanSat Kalman filter](https://github.com/baleshwarece-jpg/satdepekf)

## Contact

[baleshwarece@gmail.com](mailto:baleshwarece@gmail.com) · [LinkedIn](https://www.linkedin.com/in/baleshwar-s-15a841379/)
