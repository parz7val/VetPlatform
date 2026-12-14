# Codebase Audit Report

**Date:** 2026-07-13
**Focus:** Silent asynchronous errors & Code quality / Security vulnerabilities

This report summarizes findings from a read-only audit of the petfhans-platform codebase.

## 1. Silent Asynchronous Errors

These errors occur when promise rejections are swallowed using empty catch blocks (`.catch(() => {})`). This can lead to poor user experiences and hidden bugs.

### 1.1. Stripe Configuration Fetch Failure
- **File:** `src/app/admin/AdminDashboardClient.tsx`
- **Line Number:** 65
- **Explanation:** The API call to fetch Stripe configuration inside `useEffect` catches errors silently. If it fails, the user is unaware and the dashboard might show empty states.
- **Recommended Fix:** Log the error using `console.error` and optionally set an error state to display a warning to the admin.

### 1.2. Vet Pets Fetch Failure
- **File:** `src/app/vet/(protected)/invitations/new/page.tsx`
- **Line Number:** 20
- **Explanation:** The API call to fetch the vet's pets (`/api/vet/pets`) has an empty `.catch(() => {})`. If the request fails, the dropdown for pets will be empty and the user won't know why.
- **Recommended Fix:** Log the error and set an error state using `setError('Error loading pets')` to notify the user.

### 1.3. Rating Submission Failure
- **File:** `src/components/video/WebRTCRoom.tsx`
- **Line Number:** 66
- **Explanation:** In the `RatingModal` component, the submission of the call rating uses `.catch(() => {})`. If the submission fails due to network issues, it is ignored and the UI proceeds to show a false success message.
- **Recommended Fix:** `catch` the error and display a toast or an inline error message so the user knows their rating wasn't saved.

### 1.4. WebRTC ICE Candidate Failure
- **File:** `src/hooks/useWebRTCCall.ts`
- **Line Numbers:** 312, 321, 327
- **Explanation:** When adding a new ICE candidate via `pc.addIceCandidate(...)`, the Promise rejection is silenced with `.catch(() => {})`. This hides potential WebRTC signaling issues during debugging.
- **Recommended Fix:** Replace with `.catch(err => console.warn('Failed to add ICE candidate', err))` to aid in debugging without breaking the flow.

### 1.5. Clipboard Copy Failure
- **File:** `src/components/owner/tabs/PetDocsTab.tsx`
- **Line Numbers:** 651, 695, 934
- **Explanation:** The `navigator.clipboard.writeText(shareUrl)` promise catches errors with an empty block. If the browser denies clipboard access, the user receives no feedback that the copy operation failed.
- **Recommended Fix:** Add an error notification inside the catch block: `.catch(() => addToast('Error al copiar el enlace', 'error'))`.


## 2. Code Quality & Security Vulnerabilities

These findings cover configuration best practices, input validation, and sensitive data exposure.

### 2.1. Improper Configuration Modification at Runtime
- **File:** `src/app/api/admin/stripe-config/route.ts`
- **Line Numbers:** 61-78
- **Explanation:** The API route takes `secretKey` and `publicKey` from the user and directly modifies `.env.local` at runtime using `fs.writeFileSync`. Modifying the filesystem during runtime is a poor configuration practice. It won't persist across deployments in ephemeral environments and can pose security risks if input is not rigorously validated.
- **Recommended Fix:** Store dynamic application configurations (like Stripe keys) securely in the database and read them dynamically during runtime instead of rewriting `.env.local`.

### 2.2. Missing Input Validation in API Routes
- **File:** `src/app/api/auth/register/route.ts` (and similar routes like `accept-invite/route.ts`)
- **Line Numbers:** 10, 16
- **Explanation:** The route destructs variables (`email, password, full_name, gender`) directly from `await req.json()` and calls string methods like `email?.trim()` without type validation. If a client sends an object instead of a string (e.g., `{"email": {"foo": "bar"}}`), `.trim()` will throw an unhandled exception, causing a 500 Internal Server Error rather than gracefully returning a 400 Bad Request.
- **Recommended Fix:** Implement robust input schema validation using a library like `zod` to ensure request payloads match expected types before processing them.

### 2.3. Sensitive Application Data Logging
- **File:** `src/app/api/video/token/route.ts`
- **Line Numbers:** 175-182
- **Explanation:** The application logs potentially sensitive Jitsi configuration identifiers (`jitsiAppId` and `jitsiKeyId`) to the console using `substring(0, 20)`. If these keys are shorter than 20 characters, they may be fully exposed in the logs.
- **Recommended Fix:** Avoid logging application secrets entirely. If logging is necessary for debugging, use a much shorter mask (e.g., the first 4 characters) or log a cryptographic hash of the keys.
