# CardioGuard EHR & CDSS — Dec 23 Prototype Presentation Script (10-Min Live Demo + 5-Min Q&A)

- **Date & Time:** Wednesday, December 23, 2026 (Session starts 07:00 AM WIB — 15 min per group)
- **Zoom Link:** https://uii.zoom.us/j/94633524702 *(or attend offline in class)*
- **Live Prototype to Share Screen:** https://alhamidi1.github.io/cardioguard-cdss/
- **Backup Local Files:** `CardioGuard_CDSS_Scientific_Poster_A1.pdf` + `Final_Project_PAIM_IP_2026_CardioGuard_CDSS` Google Doc

**Team Order (2.5 minutes each):**
1. **Abdullah Noman Mohammed Al-Hamidi (`24523229`)** — **5-Role Staff Sign-In** & **Puskesmas Nurse** Triage (`+ Record Vitals` + RBAC Proof)
2. **Hilman Dhafin Rasyadi (`24523032`)** — **General Practitioner**: Elevated Bento **Circular Risk Gauge**, Trend Sparklines, **SOAP Sign-Off** & **28 Rules**
3. **La Ode Julfikar (`24523077`)** — **Clinical Pharmacist** (Allergy Alert & Dispensing) & **Cardiologist (Sp.JP)** Referral Inbox
4. **Mohammed Aatef Abdula-Moula Saleh (`24523270`)** — **Medical Records (RMIK)** (`SATUSEHAT` FHIR R4), **Model Validation** & **SUS**

---

## Part 1 — Staff Sign-In & Puskesmas Nurse Role (~2.5 min) — *Abdullah*
**Screen Action:** Open https://alhamidi1.github.io/cardioguard-cdss/ (starts on the **Staff Sign-In Portal**).

> *"Assalamu'alaikum Dr. Sri and everyone. Today we demonstrate **CardioGuard EHR** — a real cardiovascular Clinical Decision Support System & Role-Based EHR built for Indonesian **Puskesmas** (ILP Klaster 3).  
> It opens with a **5-Role Staff Sign-In Portal**: Nurse, General Practitioner, Clinical Pharmacist, Cardiologist (Sp.JP), and Medical Records (RMIK). All staff can **read** the shared patient chart, while **write actions** are strictly enforced by role."*

**Screen Action:** Click **`Sign In →`** on **`Puskesmas Nurse` (`Ns. Ratna Dewi, S.Kep`)** → open **`Tn. Budi Santoso`** → briefly open **`Clinical Note (SOAP)`** to show the amber **`Read-only view: requires General Practitioner`** lock banner.

> *"As the **Nurse**, I can register patients and record vitals — but notice when I open **Clinical Note (SOAP)**, it is locked read-only because Nurses cannot prescribe or sign doctor notes."*

---

## Part 2 — General Practitioner, Risk Gauge & 28 Rules (~2.5 min) — *Hilman*
**Screen Action:** Click **`Switch to GP →`** right on the lock banner (or bottom-left **`Switch User`**) → click **`Patient Summary`** on **`Tn. Budi Santoso`**. *(Tip: click the **collapse button** next to the brand logo in the dark sidebar anytime to fold it into a compact icon rail for extra chart space.)*

> *"Thank you, Abdullah. Now signed in as **dr. Ahmad Fauzi (GP)**, the **Patient Summary** highlights everything immediately in our Elevated Clinical Bento layout:  
> - **Circular 10-Year Risk Gauge:** **`85.1% High Risk`** (`Lipids Model`) vs **`75.0%`** (`BMI Backup` if a clinic has no lab), **`Composite CF 0.98`**, **`18/28 rules fired`**.  
> - **Risk Factor Breakdown Bars:** Visually shows Blood Pressure, Cholesterol/HDL, Diabetes, and Smoking driving the risk.  
> - **Trend Sparklines:** Tracks Blood Pressure (`148 → 164`) and Total Cholesterol (`241 → 262`) across 4 clinic visits."*

**Screen Action:** Click **`Clinical Note (SOAP)`** → click **`Sign & Finalize Encounter`**, then click **`CDSS Rules (18/28)`** to show **Forward Chaining** (`View All 28 Rules`) and **Backward Chaining Goal Verifier** (`PROVEN`, `CF 0.6500`).

---

## Part 3 — Pharmacist & Cardiologist (Sp.JP) Roles (~2.5 min) — *La Ode*
**Screen Action:** Bottom-left **`Switch User`** → **`Clinical Pharmacist` (`apt. Dini Kusuma, S.Farm`)** (auto-lands on **`Pharmacy Queue`**). Highlight **`Ny. Siti Rahmawati`**'s red **`Allergies: Penicillin (mild rash)`** alert, check the safety boxes on **`Tn. Budi Santoso`**, and click **`Dispense Medication`**.

> *"Thank you, Hilman. Switching to **Clinical Pharmacist** takes me straight to **Pharmacy Queue**. I verify guideline-aligned prescriptions (Amlodipine/Valsartan, Atorvastatin, Metformin), check allergy warnings like **Penicillin**, and record dispensing."*

**Screen Action:** Bottom-left **`Switch User`** → **`Cardiologist (Sp.JP)` (`dr. Hendra Gunawan, Sp.JP`)** (auto-lands on **`Sp.JP Referrals`**). Click **`Letter`** to show the printable **Surat Rujukan Sp.JP**, then click **`Accept Referral`**.

> *"As the **Hospital Cardiologist (Sp.JP)**, I receive only high-risk and urgent referrals with BP, ECG findings (`Oldpeak 1.8 mm`, `Flat ST slope`, `BP Crisis ≥180/120`), Risk %, and CF — ready to review and accept."*

---

## Part 4 — Medical Records (SATUSEHAT FHIR), Validation & SUS (~2.5 min) — *Mohammed Aatef*
**Screen Action:** Bottom-left **`Switch User`** → **`Medical Records & QA` (`Rizky Pratama, A.Md.RMIK`)** (auto-lands on **`SATUSEHAT`**). Download **`JSON`** and click **`Sync Now`** on **`Tn. Budi Santoso`**.

> *"Thank you, La Ode. Finally, **Medical Records (RMIK)** audits every patient's **ICD-10** diagnoses and **HL7 FHIR R4 JSON** bundle (`14` resources for Tn. Budi Santoso), and marks the encounter **Synced** to **SATUSEHAT**."*

**Screen Action:** Click **`Model Validation`** (drag CF slider, show **`AUC = 0.8473`**, **`2×2`**, Bayes prevalence toggle, and **`5×6 K×L`** matrix), then click **`Usability (SUS)`**.

> *"Under **Model Validation**, our **UCI Cleveland** test (`n=297` complete `AUC = 0.8473` / `n=303` imputed `AUC = 0.8520`) confirms reliable screening accuracy. **Usability (SUS)** keeps a clean log ready for real 10-item clinician surveys (target `≥ 75`). Thank you Dr. Sri — we welcome your questions!"*

---

## 5 Quick Q&A Answers (Simple English)
1. **Is this real Role-Based Access Control (RBAC)?**  
   *"Yes — Read-All, Role-Enforced Write RBAC. Every role can read patient history and allergies for safety, while write actions (Triage, SOAP Sign-Off, Rx Dispense, Sp.JP Accept, SATUSEHAT Sync) are strictly locked to the authorized role."*
2. **Why combine Framingham math with IF–THEN rules?**  
   *"Framingham calculates the exact 10-year percentage risk, while the 28 IF–THEN rules explain **why** and give clear, guideline-aligned clinical actions."*
3. **What is the difference between Forward and Backward Chaining?**  
   *"Forward Chaining starts from patient data to find all risks and ICD-10 codes (`18/28`). Backward Chaining starts from a question (like 'Need Sp.JP referral?') and proves Yes or No."*
4. **What if a clinic doesn't have a cholesterol lab?**  
   *"Check **No lab test (use BMI backup)** in Vitals or the Record Vitals drawer — it switches live to the **Framingham 2008 BMI** model (`75.0%` for Tn. Budi Santoso)."*
5. **Can this replace a doctor?**  
   *"No — it is decision **support**. The GP always reviews the risk drivers, edits the SOAP note, and signs off final treatment."*
