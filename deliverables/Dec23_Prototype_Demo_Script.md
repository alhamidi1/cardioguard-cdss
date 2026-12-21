# CardioGuard CDSS — Dec 23 Prototype Presentation Script (10-Min Live Demo + 5-Min Q&A)

- **Date & Time:** Wednesday, December 23, 2026 (Session starts 07:00 AM WIB — 15 min per group)
- **Zoom Link:** https://uii.zoom.us/j/94633524702 *(or attend offline in class)*
- **Live Prototype to Share Screen:** https://alhamidi1.github.io/cardioguard-cdss/
- **Backup Local Files:** `CardioGuard_CDSS_Scientific_Poster_A1.pdf` + `Final_Project_PAIM_IP_2026_CardioGuard_CDSS` Google Doc

**Team Order (2.5 minutes each):**
1. **Abdullah Noman Mohammed Al-Hamidi (`24523229`)** — Intro & Clean **Patients** List
2. **Hilman Dhafin Rasyadi (`24523032`)** — Guided **Checkup** & **Optional ECG** Accordion
3. **La Ode Julfikar (`24523077`)** — **Care Team Hand-Off** & **Rules & Reasoning**
4. **Mohammed Aatef Abdula-Moula Saleh (`24523270`)** — **Referral / FHIR Export**, **Model Validation** & **SUS**

---

## Part 1 — Intro & Clean Patients List (~2.5 min) — *Abdullah*
**Screen Action:** Open https://alhamidi1.github.io/cardioguard-cdss/ and stay on **`Patients`**.

> *"Assalamu'alaikum Dr. Sri and everyone. Today we present **CardioGuard** — a simple, calm heart-risk screening tool for Indonesian **Puskesmas** (ILP Klaster 3).  
> We designed the app so a nurse or doctor can understand every patient in seconds, without cluttered role-switching menus.  
> Right here on **Patients**, you see 4 clean columns: **Patient**, **Blood Pressure**, **Heart Risk**, and **Check Patient →**. You can filter by **All**, **High Risk**, or **Completed**, or click **+ New Patient** in the top-right to add someone new."*

**Screen Action:** Click **`Check Patient →`** on **`Tn. Budi Santoso`**.

---

## Part 2 — Guided Checkup & Optional ECG (~2.5 min) — *Hilman*
**Screen Action:** Point to **`Basic Checkup`** on the left and the **`10-Year Heart Risk`** card on the right.

> *"Thank you, Abdullah. Inside **Checkup**, we only show the **6 basic everyday numbers** by default: **Age**, **Sex**, **Blood Pressure**, and **Cholesterol** — plus simple toggles for **BP medicine**, **Diabetes**, and **Active Smoker**.  
> If a small clinic has no cholesterol lab test, clicking **'No lab test? Use BMI instead'** switches instantly to the **Framingham 2008 BMI backup model**.  
> For patients with chest pain or ECG results, we tuck those extra fields neatly inside **'Optional: Chest Pain & ECG'** so the main screen stays calm and easy to read."*

**Screen Action:** Briefly click **`No lab test? Use BMI instead`** (show risk updates live from `85.1%` to `75.0%`), click back to lipids, then open **`Optional: Chest Pain & ECG`** briefly to show the 5 active findings.

> *"On the right, the answer is unmistakable: **`85.1% High Risk`**, a plain-English headline (**'Needs Doctor Review & Heart Specialist Referral'**), and the **Top 3 Next Steps**."*

---

## Part 3 — Care Team Hand-Off & Rules & Reasoning (~2.5 min) — *La Ode*
**Screen Action:** Scroll down slightly on the right column to show **`Care Team Hand-Off`**. Click step 2 (**`2. Doctor Plan`**) to sign it.

> *"Thank you, Hilman. Instead of locking users into 5 confusing separate dashboards, our **Care Team Hand-Off** tracker puts all **5 intended users** in one place on the patient record:  
> **1. Nurse Intake → 2. Doctor Plan → 3. Pharmacy Rx → 4. Heart Specialist (SpJP) → 5. SATUSEHAT Sync**.  
> Clicking a step updates its status and timestamp immediately."*

**Screen Action:** Click **`View Rules, ICD-10 & FHIR Details →`** (opens the **`Rules & Reasoning`** tab). Toggle **`View All 28 Rules`**, then point to the **Backward Chaining Verifier** (`PROVEN`, `CF`).

> *"Whenever someone wants to verify **why** the app gave an alert, the **Rules & Reasoning** tab shows all **ICD-10 diagnoses**, the **Forward Chaining Trace** (`18/28` fired rules), and the **Backward Chaining Verifier** proving goals like **Urgent Cardiology Referral**."*

---

## Part 4 — Export / FHIR, Model Validation & SUS (~2.5 min) — *Mohammed Aatef*
**Screen Action:** Click **`Export / Referral`** (top-right button) to show the printable **Referral Summary** and switch to **`SATUSEHAT FHIR R4 JSON`**, then close the modal.

> *"Thank you, La Ode. With one click on **Export / Referral**, clinicians can print a clean referral letter or copy/download the **SATUSEHAT HL7 FHIR R4 JSON** bundle."*

**Screen Action:** Click **`Model Validation`** in the left sidebar (drag the CF threshold slider, show **`AUC = 0.8473`**, **`2×2`** matrix, and **`5×6 K×L`** matrix). Then click **`Usability (SUS)`**.

> *"Under **Model Validation**, our real **UCI Cleveland** test (`n=297` complete / `303` imputed) achieves **`AUC = 0.8473`**, **`73.7%` Sensitivity**, and **`81.9%` Specificity**.  
> And **Usability (SUS)** keeps a clean log ready for real 10-item clinician surveys (target `≥ 75`). Thank you Dr. Sri — we welcome your questions!"*

---

## 5 Quick Q&A Answers (Simple English)
1. **How does the app support all 5 intended users if there is only one workspace?**  
   *"All 5 users share one patient record through the **Care Team Hand-Off** tracker — Nurse Intake, Doctor Plan, Pharmacy Rx, Heart Specialist, and SATUSEHAT Sync — with zero confusing role switching."*
2. **Why combine Framingham math with IF–THEN rules?**  
   *"Framingham gives an accurate percentage risk score, while IF–THEN rules explain the exact reasons and next steps in plain language."*
3. **What is the difference between Forward and Backward Chaining?**  
   *"Forward Chaining starts from patient data to find all risks and codes. Backward Chaining starts from a question (like 'Need referral?') and proves Yes or No."*
4. **What if a clinic doesn't have a cholesterol lab?**  
   *"Click **'No lab test? Use BMI instead'** and CardioGuard switches automatically to the **Framingham 2008 BMI backup model**."*
5. **Can this replace a doctor?**  
   *"No — it is decision **support** only. The doctor always reviews and signs off the final care plan."*
