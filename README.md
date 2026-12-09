# CardioGuard CDSS — Integrated Primary-Care Cardiovascular & Metabolic Clinical Decision Support System

**Course:** Medical Informatics Application Development - A (Informatics IP, Universitas Islam Indonesia)  
**Lecturer:** Dr. Sri Kusumadewi, S.Si., M.T.  
**Group Members:**
1. Abdullah Noman Mohammed Al-Hamidi (`24523229`)
2. Hilman Dhafin Rasyadi (`24523032`)
3. La Ode Julfikar (`24523077`)
4. Mohammed Aatef Abdula-Moula Saleh (`24523270`)

**Live Interactive Prototype:** https://alhamidi1.github.io/cardioguard-cdss/  
**GitHub Repository:** https://github.com/alhamidi1/cardioguard-cdss

---

## System Overview
CardioGuard CDSS is a hybrid knowledge-based and quantitative cardiovascular & metabolic Clinical Decision Support System tailored for Indonesian **Puskesmas** (primary care) workflows, aligned with **PERKI / WHO PEN** clinical protocols, **ICD-10** auto-coding, and **SATUSEHAT HL7 FHIR R4** interoperability.

### Core Capabilities
1. **Framingham 2008 10-Year CVD Risk Engine** (*D'Agostino et al., Circulation 2008*): Sex-specific Cox regression equations for both the **Lipids Model** and the **BMI Office Model** (when lab lipids are unavailable).
2. **28 Explicit Clinical IF-THEN Rules (`R01–R28`)**: Covering BP staging & hypertensive urgency, dyslipidemia, T2DM & metabolic syndrome, smoking, Framingham tiering, statin/antihypertensive pharmacotherapy, ischemic ECG indicators, urgent cardiology (`SpJP`) referral, and ICD-10 auto-coding (`I10`, `I16.9`, `E11.9`, `E78.5`, `I20.9`, `I25.9`, `I63.9`, `Z87.891`, etc.).
3. **Dual Inference & MYCIN Certainty Factor (`CF_combine`)**:
   - **Forward Chaining** (data-driven cycle trace)
   - **Backward Chaining** (goal-driven hypothesis proof trace across 5 clinical goals)
4. **CDSS Credibility Testing Suite (Lecture 19 & 20)**:
   - Evaluated on the real **UCI Heart Disease (Cleveland)** dataset (`n=303` total; `n=297` complete cases + `n=303` mode-imputed).
   - Computes every Lecture 19 & 20 metric: 2×2 Matrix (`A=TP, B=FP, C=FN, D=TN`), Sensitivity, Specificity, FNR, FPR, PPV, NPV, FOR, FDR, **Prevalence-Adjusted PPV & NPV** (12% & 20% primary care), Youden Index, `LR+`, `LR-`, Diagnostic Odds Ratio (`DOR`), ROC Curve & AUC (`0.8473` complete / `0.8520` imputed), and the **5×6 Multiple Diseases K×L Confusion Matrix** (including unmodeled non-cardiac mimic `R`).
5. **Interactive Clinical Web Prototype (`prototype/`)**:
   - Puskesmas Triage Dashboard, Clinical Intake Form, Live Forward & Backward Chaining Explanation + SATUSEHAT FHIR R4 Bundle Export, Interactive UCI Credibility & ROC Validation Lab, and External SUS Usability Testing Form.

---

## Repository Structure
- `engine/` — Python CDSS engine (`cdss_engine.py`), credibility testing (`credibility_testing.py`), UCI Cleveland dataset (`data/`), verified JSON outputs (`results/`), 300 DPI figures (`figures/`), and unit tests (`test_cdss.py`).
- `prototype/` — React + Vite + TypeScript + Tailwind web prototype with automated Python↔TypeScript parity tests (`vitest`).
- `.github/workflows/deploy.yml` — Automated CI test, build, and GitHub Pages deployment.

## Quick Verification
```bash
# 1. Run Python engine & credibility tests
cd engine
python3 credibility_testing.py
python3 -m unittest -v test_cdss.py

# 2. Run Prototype parity tests & build
cd ../prototype
npm ci
npm test
npm run build
```
