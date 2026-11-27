# Elakar Technician code review

Reviewed the working tree on 25 November 2026, including pending frontend and backend changes. The Profile measurements below come from Chrome with fixture accounts. The other findings come from source inspection and, for API packaging, evaluated MSBuild metadata.

## Profile editing

At 390 × 844, Save changes originally started 1,337 pixels from the top in Bengali and 1,361 pixels in English. After submitting an incomplete address, the bottom of the validation message was roughly 300 pixels above the viewport. A provider could press Save and see no explanation for staying on the form.

The editor now keeps Save and Cancel below the scrolling fields. It shows progress and errors with those controls, including the case where the details have saved and the photo still needs a retry. Full Profile names the destination and keeps the success message in view even when the provider returns to a previously scrolled screen. [Editor](../src/features/profile/screens/edit.tsx) · [Feedback](../src/features/profile/profile-feedback.tsx) · [Browser regression](../scripts/test-profile-editor-web.cjs)

One navigation issue remains. The overview offers **View Full Profile**, and the next screen puts **Edit Profile** after the private details. The overview browser suite expects direct editing and stops at that assertion. Restore the shortcut using the existing draft-entry action and align the bilingual assertions with the current translations. [Overview](../src/features/profile/screens/index.tsx) · [Overview test](../scripts/test-profile-web.cjs)

## Fix before distributing an API build

**Local database credentials can enter a release artifact.** The setup script writes the local connection string into `appsettings.Local.json`. In this checkout MSBuild reports `PreserveNewest` for both build and publish output on this file. A publish from a configured developer workspace therefore includes the file despite its Git ignore rule. Exclude it from both outputs, retain local source-tree loading and add an artifact check for the filename. [API project](../backend/ElakarTechnician.Api/ElakarTechnician.Api.csproj) · [Local setup](../scripts/setup-local-db.py)

## Correctness and ownership

| Finding | Focused change |
| --- | --- |
| **Profile expiry.** A rejected profile save can leave private fields visible and editable. The shared transport exempts every request to `/me` from expiry handling. Profile updates use `PUT /me`, while the restoration query handles the guest response only for its own read. | Restrict the exemption to the restoration GET. Exercise an expired details-only save separately from an expired photo upload. [Transport](../src/lib/api.ts) · [Profile API](../src/features/profile/profile-api.ts) |
| **Quiz progress.** A transient background draw-refresh error unmounts the assessment. Its local question index and selections disappear, even if Retry returns the same draw. | Retain answers for the current draw while displaying a retryable refresh error. Reset on a new draw, revision or authoritative prerequisite change. [Quiz screen](../src/features/learning/quiz-screen.tsx) |
| **Course Studio drafts.** While a confirmed reload is in flight, the form still accepts edits. The eventual response replaces those edits. The editor has separate loading and busy flags, and only some controls check both. | Use one operation state for reload, save, publish and upload. Give one controller ownership of draft adoption and leave protection, with lesson and quiz panels responsible for rendering. [Course editor](../src/features/admin/components/course-editor.tsx) |
| **Course publication.** Course Studio accepts duplicate answer labels in one language. Two identical Bengali choices can earn different scores because scoring uses their positions. The archive validator already checks each language independently. | Apply equivalent uniqueness checks to live publication, including duplicate prompts in randomized banks. Keep incomplete drafts savable. [API validator](../backend/ElakarTechnician.Api/Shared/Courses/CourseValidation.cs) · [Archive validator](../scripts/validate-course-content.cjs) |
| **Account creation.** Signup commits the provider, session and SMS proof consumption before reading back the profile on another connection. If that read fails, a native client sees a failed signup and receives no token for the account it just created. | Read the response profile on the transaction connection and deliver the session after commit. Test a failure while preparing the response profile. [Auth workflow](../backend/ElakarTechnician.Api/Features/Auth/AuthWorkflows.cs) · [Profile query](../backend/ElakarTechnician.Api/Features/Providers/ProviderQueries.cs) |

## Scaling costs visible in the code

| Operation | Cost and change |
| --- | --- |
| Health probe | Each probe fetches and deserializes every published lesson and question bank to count courses. A count over current publications can also serve as the database readiness check. [Endpoint](../backend/ElakarTechnician.Api/Program.cs) · [Catalog query](../backend/ElakarTechnician.Api/Features/Learning/DatabaseCourseCatalog.cs) |
| Recording lesson progress | Reading `Course.Key` serializes and hashes the entire bilingual course. One lesson update reads it repeatedly, including during the progress transaction. Carry the immutable publication's stored revision through the workflow and reserve hashing for creation or comparison of content. [Revision](../backend/ElakarTechnician.Api/Shared/Courses/Course.cs) · [Progress operations](../backend/ElakarTechnician.Api/Features/Learning/LearningProgress.cs) |
| Replacing a profile photo | Each upload creates a unique public file. Replacing the database URL leaves the previous file in storage. A failed database update also leaves the new file behind. Capture the old reference during the swap and clean up unreferenced files after commit, with recovery for interrupted writes. [Profile writes](../backend/ElakarTechnician.Api/Features/Providers/ProviderWorkflows.cs) · [Photo storage](../backend/ElakarTechnician.Api/Infrastructure/Files/ProfilePhotoStorage.cs) |
| Loading more nearby technicians | Pagination bounds the API response, but each additional page keeps every previous card and photo mounted in a scrolling view. Use a virtualized list keyed by provider ID, with the current search controls and pagination action in its header and footer. [Nearby providers](../src/features/discovery/nearby-providers-screen.tsx) |

## Architecture worth keeping

The frontend's route adapters are small, and feature-specific API calls sit beside their consumers. React Query owns confirmed server data. Account-scoped workflows own unsaved edits and protect them across navigation. The Profile footer change could use those boundaries without changing the API or adding a dependency. The clearest place to invest in readability is the Course Studio editor, where separating draft lifecycle from rendering would directly address the reload bug. [Profile flow](../src/features/profile/profile-flow.tsx) · [Learning cache](../src/features/learning/learning-cache.ts)

The API's feature modules separate HTTP endpoints, database reads and transactions. In particular, public discovery and the owner's private profile have explicit, different projections. Immutable course publications also let earlier attempts refer to exactly what the learner saw. Keep those ownership rules when addressing the catalog read costs. [Provider queries](../backend/ElakarTechnician.Api/Features/Providers/ProviderQueries.cs) · [Publication workflow](../backend/ElakarTechnician.Api/Features/CourseAdmin/CoursePublication.cs)

## Verification

Lint, TypeScript, the frontend unit suite, the .NET build and the Expo web, Android and iOS exports passed. The API suite passed 134 checks on a disposable PostgreSQL/PostGIS cluster. The Profile editor suite passed 58 checks across Bengali and English, including 320 × 568 visibility checks. On the 390 × 844 viewport the updated Save button began at pixel 780 in both languages, and the address validation message was visible directly above it.

The separate Profile overview suite stopped at its existing direct-edit assertion. Android and iOS keyboard behavior and screen-reader announcements still need physical-device verification.
