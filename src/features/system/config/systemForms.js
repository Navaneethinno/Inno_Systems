import { rowValue } from "../../../lib/rowLabel";
import { renderStatusCell } from "../../../lib/renderStatusCell";
import { API } from "../../../api/endpoints";

/**
 * Field lists mirror SYSTEM_API_GUIDE.md, which supersedes the earlier
 * captured docs where they disagree (user/add in particular is a much
 * smaller payload than earlier docs implied). Any field that references
 * another entity (module, institution, profile) is a `select` resolved by
 * name through the matching list API — the UI never asks for a raw ID
 * directly.
 *
 * `successIdField` names the key in the response's `data[0]` that
 * identifies the created row (defaults to "id"). `idField` is the key
 * SystemFormPage.jsx sends the row's identifier under when editing/deleting
 * (per System_API_Requests.md, edit/delete use `user_id` — different from
 * the add response's `id`).
 */
export const systemForms = {
  user: {
    label: "User",
    eyebrow: "Directory",
    serviceMethod: "addUser",
    editServiceMethod: "editUser",
    deleteServiceMethod: "deleteUser",
    idField: "user_id",
    // /user/list rows carry their own `user_id`; `id` there isn't the user's
    // (live, most rows on the first page shared id 12), so read user_id first.
    buildDeletePayload: (row) => ({ userId: row.user_id ?? rowValue(row) }),
    // Confirmed live via curl: /user/list requires auth ("Please log in
    // again"), i.e. a real route — so this gets the same list+add-modal
    // pattern as profile/institution/institutionModule.
    listPath: API.USER.LIST,
    // Users on another database only list with their inst_profile_id.
    institutionFilter: true,
    // Mirrors the /user/* REST paths above — see the Live Menu Updates via
    // WebSocket handoff doc ("<resource-path>/live" is generic).
    livePath: API.LIVE.USER,
    columns: [
      { key: "user_id", label: "ID", narrow: true, render: (row) => row.user_id ?? rowValue(row) ?? "—" },
      { key: "username", label: "Username" },
      { key: "profile_name", label: "Profile" },
      // The backend has been observed live flipping between
      // inst_profile_name (matches the guide) and institution_name across
      // deploys — read whichever is present.
      { key: "inst_profile_name", label: "Institution", render: (row) => row.inst_profile_name ?? row.institution_name ?? "—" },
      { key: "auth_status", label: "Status", narrow: true, render: renderStatusCell },
    ],
    // Per the guide: exactly these 5 fields, all required. Earlier docs
    // showed a much bigger payload (fname/lname/email/mobile/gender/
    // address/...) — that shape isn't what /system/user/add actually
    // accepts per this capture.
    fields: [
      { name: "username", label: "Username", type: "text", required: true },
      { name: "password_hash", label: "Password", type: "password", required: true },
      {
        name: "inst_profile_id",
        label: "Institution",
        type: "select",
        required: true,
        source: { kind: "system", method: "listActiveInstitutions" },
      },
      {
        name: "profile_id",
        label: "Profile",
        type: "select",
        required: true,
        source: { kind: "system", method: "listProfilesFor", byInstitution: true },
        sameInstitution: true,
        labelKey: "profile_name",
      },
      {
        name: "pwd_policy",
        label: "Password policy",
        type: "select",
        required: true,
        source: { kind: "system", method: "listPasswordPoliciesFor", byInstitution: true },
        sameInstitution: true,
        labelKey: "policy_name",
      },
    ],
  },

  // "profile", "institution", and "institutionModule" aren't here —
  // profile/institution nest structured payloads (ProfileFormPage /
  // InstitutionFormPage), and institutionModule is a batch endpoint with
  // its own multi-row page (InstitutionModuleFormPage).
};
