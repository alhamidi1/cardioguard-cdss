# CardioGuard EHR & CDSS — Dec 23 Prototype Presentation Script (10-Min Live Demo + 5-Min Q&A)

- **Date & Time:** Wednesday, December 23, 2026 (Session starts 07:00 AM WIB — 15 min per group)
- **Zoom Link:** https://uii.zoom.us/j/94633524702 *(or attend offline in class)*
- **Live Prototype to Share Screen:** https://alhamidi1.github.io/cardioguard-cdss/
- **Design Basis:** Real-world clinical EHR patterns from **OpenMRS 3 (O3)**, **Medplum Provider**, **Elation Health**, and **Indonesian SIMPUS ILP Klaster 3 / SATUSEHAT**.
- **Backup Local Files:** `CardioGuard_CDSS_Scientific_Poster_A1.pdf` + `Final_Project_PAIM_IP_2026_CardioGuard_CDSS` Google Doc

**Team Order (2.5 minutes each):**
1. **Abdullah Noman Mohammed Al-Hamidi (`24523229`)** — **Outpatient Clinic Queue** & **Patient Summary** (`+ Record Vitals` workspace drawer)
2. **Hilman Dhafin Rasyadi (`24523032`)** — **Vitals, Labs & ECG**, **SOAP Note** & **CDSS Rules** (Forward/Backward Chaining)
3. **La Ode Julfikar (`24523077`)** — **Pharmacy Queue** (Allergy Alert & Dispensing) & **Sp.JP Cardiology Referral Inbox**
4. **Mohammed Aatef Abdula-Moula Saleh (`24523270`)** — **SATUSEHAT HL7 FHIR R4 Sync**, **Model Validation** & **SUS**

---

## Part 1 — Outpatient Queue & OpenMRS-Style Patient Summary (~2.5 min) — *Abdullah*
**Screen Action:** Open https://alhamidi1.github.io/cardioguard-cdss/ → stay on **`Outpatient Queue`** (show global quick-search, 4 KPI tiles, status tabs, clean 6-column table) → click **`Open Chart →`** on **`Tn. Budi Santoso`**.

> *"Assalamu'alaikum Dr. Sri and everyone. Today we demonstrate **CardioGuard EHR** — a real-world primary-care cardiovascular workstation designed for Indonesian **Puskesmas** (ILP Klaster 3), inspired by **OpenMRS 3 (O3)**, **Medplum Provider**, and **Elation Health**.  
> On the **Outpatient Clinic Queue**, staff see active visits, waiting triage, high-risk flags, and completed visits at a glance.  
> Opening **Tn. Budi Santoso** shows our persistent **Patient Banner** and pinned **Vitals & Screening Strip** (with abnormal values highlighted and a **Normal ranges** button). Everything stays visible across all 6 chart sections."*

**Screen Action:** Click **`+ Record Vitals`** in the top-right banner to slide open the **OpenMRS-style right workspace drawer**, point to live recalculated **10-Yr Risk**, and close it.

---

## Part 2 — Vitals/ECG, SOAP Note & CDSS Rules (~2.5 min) — *Hilman*
**Screen Action:** Click **`Vitals, Labs & ECG`** on the left chart rail (show the **`No lab test (use BMI backup model)`** checkbox + longitudinal flowsheet comparing prior visits vs Today). Then click **`Clinical Note (SOAP)`** (show editable S/O/A/P draft + CDSS Care Plan Checklist).

> *"Thank you, Abdullah. In **Vitals, Labs & ECG**, nurses or doctors can edit BP, lipids, fasting sugar, and ECG findings — or switch to the **Framingham BMI backup model** if a clinic has no lab. The longitudinal flowsheet compares today's numbers against prior visits.  
> Under **Clinical Note (SOAP)**, doctors get an auto-drafted S/O/A/P note with ICD-10 diagnoses and medication plans ready to review, edit, and sign."*

**Screen Action:** Click **`Sign & Finalize Encounter`**, then click **`CDSS Rules (18/28)`** to show the **Forward Chaining Trace**, **`View All 28 Rules`**, and **Backward Chaining Goal Verifier** (`PROVEN (1/3 rules), CF 0.6500`).

---

## Part 3 — Pharmacy Queue & Cardiology Sp.JP Referral Inbox (~2.5 min) — *La Ode*
**Screen Action:** Click **`Pharmacy Queue`** in the left sidebar → highlight **`Ny. Siti Rahmawati`**'s red **`Allergies: Penicillin (mild rash)`** banner → check the two safety boxes on **`Tn. Budi Santoso`** and click **`Dispense Medication`**.

> *"Thank you, Hilman. In **Pharmacy Queue**, pharmacists verify the guideline-aligned prescriptions generated from our rules — such as Amlodipine, Atorvastatin, and Metformin — check allergy alerts like **Penicillin**, and record dispensing directly into the patient's timeline."*

**Screen Action:** Click **`Sp.JP Referrals`** → click **`Letter`** on **`Tn. Budi Santoso`** to show the printable **Surat Rujukan Sp.JP**, then click **`Accept Referral`**.

> *"And in **Sp.JP Referrals**, hospital cardiologists receive only urgent and high-risk referrals with BP, ECG findings, Risk %, and CF — ready to review the referral letter and accept."*

---

## Part 4 — SATUSEHAT FHIR R4, Model Validation & SUS (~2.5 min) — *Mohammed Aatef*
**Screen Action:** Click **`SATUSEHAT`** in the left sidebar → click **`JSON`** or **`Sync Now`** on **`Tn. Budi Santoso`**.

> *"Thank you, La Ode. Under **SATUSEHAT**, medical records staff audit every patient's **ICD-10** diagnoses and **HL7 FHIR R4** bundle (`14` resources for Tn. Budi Santoso), download the JSON, and mark the record **Synced**."*

**Screen Action:** Click **`Model Validation`** (drag CF threshold slider, show **`AUC = 0.8473`**, **`2×2`**, Bayes clinic prevalence toggle, and **`5×6 K×L`** matrix), then click **`Usability Survey (SUS)`**.

> *"Finally, **Model Validation** shows our real **UCI Cleveland** test (`n=297` complete `AUC = 0.8473` / `n=303` imputed `AUC = 0.8520`), and **Usability Survey (SUS)** lets clinics log real 10-item feedback (target `≥ 75`). Thank you Dr. Sri — we welcome your questions!"*

---

## 5 Quick Q&A Answers (Simple English)
1. **Why does this look different from generic dashboards?**  
   *"We modeled it on real EHR systems — **OpenMRS 3** (deep teal header, sticky patient banner, vitals strip, right workspace drawer), **Medplum** (care team tasks & FHIR resources), and **Elation Health** (chronological timeline & SOAP notes)."*
2. **How do all 5 users share the system without getting locked out?**  
   *"All 5 roles share the same live patient record across **Outpatient Queue**, **Pharmacy Queue**, **Sp.JP Referrals**, and **SATUSEHAT**, with the top-right clinician switcher attributing actions to the right staff member."*
3. **What if a clinic has no cholesterol lab?**  
   *"Toggle **No lab test (use BMI backup model)** in Vitals or the Record Vitals drawer — it switches immediately to **Framingham 2008 BMI**."*
4. **How do Forward and Backward Chaining work together?**  
   *"Forward Chaining reads patient facts to fire applicable rules (`18/28`) and assign ICD-10 codes. Backward Chaining starts from a question (like 'Need Sp.JP referral?') and proves Yes or No."*
5. **Can this replace a doctor?**  
   *"No — it is decision **support**. Clinicians always review, edit the SOAP note, check allergies, and sign off final orders."*
