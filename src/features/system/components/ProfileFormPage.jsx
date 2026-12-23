import { useEffect, useMemo, useRef, useState } from "react";
import { masterDataService } from "../../masterData/services/masterDataService";
import { systemService } from "../services/systemService";
import { rowLabel, rowValue } from "../../../lib/rowLabel";
import { TextField } from "../../../components/ui/TextField";
import { Select } from "../../../components/ui/Select";
import { Button } from "../../../components/ui/Button";
import { Modal } from "../../../components/ui/Modal";
import { EmptyState } from "../../../components/ui/EmptyState";
import { Alert } from "../../../components/ui/Alert";
import { SkeletonList } from "../../../components/ui/Skeleton";
import { renderStatusCell } from "../../../lib/renderStatusCell";
import { EntityManagerPage } from "./EntityManagerPage";
import { InstitutionFilter, SeparateInstitutionsNote } from "../../../components/ui/InstitutionScope";
import { useInstitutionScope } from "../../../hooks/useInstitutionScope";
import { RowActions } from "./RowActions";
import { API } from "../../../api/endpoints";
import { EDIT_WAITING, statusCode } from "../../../lib/statusCodes";
import "./ProfileFormPage.css";

function ProfileForm({ row, onSuccess, onCancel }) {
  const isEdit = Boolean(row);
  const [profileName, setProfileName] = useState(isEdit ? row.profile_name ?? "" : "");
  const [instProfileId, setInstProfileId] = useState(isEdit ? String(row.inst_profile_id ?? "") : "");
  const [institutions, setInstitutions] = useState([]);
  const [menus, setMenus] = useState([]);
  const [actions, setActions] = useState([]); // the full /master/action catalog — same list offered on every menu
  const [assignments, setAssignments] = useState({}); // menu_id -> { included, actionIds: Set }
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState(null);
  // The form is long; bring a new error into view rather than leave it
  // above the scroll position, out of sight of the Save button.
  const errorRef = useRef(null);
  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [error]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setIsLoading(true);
      try {
        // Every /user/profile/list row carries menu_actions, so editing
        // prefills from the row itself; the one-profile fetch is only a
        // fallback for a row that somehow lacks them.
        //
        // Actions offered per menu come straight from /master/action (all
        // 6: Add, View, Edit, Delete, Authorise, Self) rather than being
        // filtered down to whatever's been linked via Menu Actions master
        // data — a permission a menu doesn't have a matching Menu Action
        // row for yet should still be assignable here.
        const [instRows, menuRows, actionRows, profileDetail] = await Promise.all([
          systemService.listActiveInstitutions(),
          masterDataService.list("menu"),
          masterDataService.list("action"),
          !isEdit ? null : row.menu_actions ? row : systemService.getProfile(rowValue(row)),
        ]);
        if (cancelled) return;

        setInstitutions(instRows);
        setMenus(menuRows);
        setActions(actionRows);

        if (profileDetail?.menu_actions) {
          const seeded = Object.fromEntries(
            profileDetail.menu_actions.map((ma) => [
              String(ma.menu_id),
              { included: true, actionIds: new Set(ma.actions ?? []) },
            ])
          );
          setAssignments(seeded);
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // isEdit/row are fixed for this component instance's lifetime (a new
    // modal mounts per row), so this still only runs once.
  }, [isEdit, row]);

  const institutionOptions = useMemo(
    () => institutions.map((row) => ({ value: rowValue(row), label: rowLabel(row) })),
    [institutions]
  );

  const toggleMenu = (menuId, included) => {
    setAssignments((prev) => ({
      ...prev,
      [menuId]: { included, actionIds: new Set(prev[menuId]?.actionIds) },
    }));
  };

  const toggleAction = (menuId, actionId) => {
    setAssignments((prev) => {
      const current = prev[menuId] ?? { included: true, actionIds: new Set() };
      const nextActionIds = new Set(current.actionIds);
      if (nextActionIds.has(actionId)) {
        nextActionIds.delete(actionId);
      } else {
        nextActionIds.add(actionId);
      }
      return { ...prev, [menuId]: { ...current, actionIds: nextActionIds } };
    });
  };

  const toggleAllActions = (menuId, allActionIds, selectAll) => {
    setAssignments((prev) => {
      const current = prev[menuId] ?? { included: true, actionIds: new Set() };
      return {
        ...prev,
        [menuId]: { ...current, actionIds: new Set(selectAll ? allActionIds : []) },
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    // A ticked menu with no actions is refused by the server with only
    // "Invalid Menu Info", so name the menus here instead.
    const empty = Object.entries(assignments)
      .filter(([, a]) => a.included && a.actionIds.size === 0)
      .map(([menuId]) => rowLabel(menus.find((m) => String(rowValue(m)) === menuId) ?? { id: menuId }));
    if (empty.length) {
      setError(`Pick at least one action for ${empty.join(", ")}, or untick ${empty.length === 1 ? "it" : "them"}.`);
      return;
    }
    if (!Object.values(assignments).some((a) => a.included)) {
      setError("Tick at least one menu.");
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      // Per SYSTEM_API_GUIDE.md, menu_info is just { menu_id, actions } —
      // no is_configuration_only field.
      const menu_info = Object.entries(assignments)
        .filter(([, a]) => a.included)
        .map(([menuId, a]) => ({
          menu_id: Number(menuId),
          actions: [...a.actionIds],
        }));

      // The real add request omits profile_id entirely (it's only present
      // when editing an existing profile) — sending 0 is not the same thing.
      const payload = {
        profile_info: {
          ...(isEdit ? { profile_id: rowValue(row) } : {}),
          profile_name: profileName,
          inst_profile_id: Number(instProfileId),
        },
        menu_info,
      };

      if (isEdit) await systemService.editProfile(payload);
      else await systemService.addProfile(payload);
      onSuccess();
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const waitingSet = isEdit ? (row.menu_actions_edited ?? row.edited_menu_actions) : null;
  const editWaiting = isEdit && (statusCode(row.process_status) === EDIT_WAITING || Boolean(waitingSet));
  const waitingMenus = Array.isArray(waitingSet) ? waitingSet.length : null;

  return (
    <form className="stack" onSubmit={handleSubmit}>
      {error && (
        <div ref={errorRef}>
          <Alert>{error}</Alert>
        </div>
      )}
      {/* The backend refuses a second edit while one waits for approval
          (process_status 3), so Save is off until it's decided. The boxes
          show the approved grants; the waiting edit's set is in
          menu_actions_edited. */}
      {editWaiting && (
        <Alert tone="warning">
          An edit is waiting for approval
          {waitingMenus != null && ` (${waitingMenus} menu${waitingMenus === 1 ? "" : "s"})`}. You can save a new one once
          it&apos;s approved or rejected. The boxes show what is approved now.
        </Alert>
      )}

      <div className="form-grid">
        <TextField
          label="Profile name"
          required
          value={profileName}
          onChange={(e) => setProfileName(e.target.value)}
        />
        <Select
          label="Institution"
          placeholder="Select institution"
          required
          options={institutionOptions}
          value={instProfileId}
          onChange={(e) => setInstProfileId(e.target.value)}
        />
      </div>

      <div className="form-section">
        <h2 className="form-section__title">Menu access</h2>
        <p className="form-section__hint">Tick a menu to grant it, then pick the actions allowed on it.</p>
      </div>
      {isLoading ? (
        <SkeletonList count={4} />
      ) : menus.length === 0 ? (
        <EmptyState message="No menus found." />
      ) : (
        <div className="pfp__menu-list">
          {menus.map((menu) => {
            const menuId = rowValue(menu);
            const assignment = assignments[menuId];
            const included = Boolean(assignment?.included);
            const allActionIds = actions.map(rowValue);
            const allSelected = allActionIds.length > 0 && allActionIds.every((id) => assignment?.actionIds?.has(id));

            return (
              <div key={menuId} className={`pfp__menu-card ${included ? "pfp__menu-card--active" : ""}`}>
                <label className="pfp__menu-header">
                  <input type="checkbox" checked={included} onChange={(e) => toggleMenu(menuId, e.target.checked)} />
                  <span>{rowLabel(menu)}</span>
                  {included && (
                    <span className="pfp__menu-count">
                      {assignment.actionIds.size} of {actions.length}
                    </span>
                  )}
                </label>

                {included && (
                  <div className="pfp__menu-body">
                    {actions.length === 0 ? (
                      <p className="pfp__no-actions">No actions available.</p>
                    ) : (
                      <>
                        <label className="check pfp__select-all">
                          <input
                            type="checkbox"
                            checked={allSelected}
                            onChange={(e) => toggleAllActions(menuId, allActionIds, e.target.checked)}
                          />
                          <span>Select all</span>
                        </label>
                        <div className="check-group">
                          {actions.map((action) => (
                            <label key={rowValue(action)} className="check">
                              <input
                                type="checkbox"
                                checked={Boolean(assignment?.actionIds?.has(rowValue(action)))}
                                onChange={() => toggleAction(menuId, rowValue(action))}
                              />
                              <span>{rowLabel(action)}</span>
                            </label>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="form-actions">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={isSaving} disabled={editWaiting}>
          {isEdit ? "Save Changes" : "Create Profile"}
        </Button>
      </div>
    </form>
  );
}

export function ProfileFormPage() {
  const scope = useInstitutionScope();
  const [editTarget, setEditTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const bumpRefresh = () => setRefreshKey((k) => k + 1);

  const handleDelete = async () => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await systemService.deleteProfile({
        profileId: rowValue(deleteTarget),
        instProfileId: deleteTarget.inst_profile_id,
      });
      setDeleteTarget(null);
      bumpRefresh();
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <EntityManagerPage
        key={refreshKey}
        title="Profiles"
        eyebrow="Access Control"
        addLabel="Add Profile"
        formWidth={720}
        columns={[
          { key: "id", label: "ID", render: (row) => rowValue(row) ?? "—" },
          { key: "name", label: "Name", render: (row) => rowLabel(row) },
          {
            key: "inst_profile_name",
            label: "Institution",
            render: (row) => row.inst_profile_name ?? row.institution_name ?? "—",
          },
          { key: "auth_status", label: "Status", narrow: true, render: renderStatusCell },
        ]}
        listPath={API.PROFILE.LIST}
        livePath={API.LIVE.PROFILE}
        params={scope.params}
        scope={
          <>
            <InstitutionFilter value={scope.instProfileId} onChange={scope.setInstProfileId} />
            <SeparateInstitutionsNote separate={scope.missing} onSelect={scope.setInstProfileId} />
          </>
        }
        renderForm={({ onSuccess, onCancel }) => <ProfileForm onSuccess={onSuccess} onCancel={onCancel} />}
        actions={(row) => (
          <RowActions row={row} onEdit={setEditTarget} onDelete={setDeleteTarget} />
        )}
      />

      {editTarget && (
        <Modal title="Edit Profile" onClose={() => setEditTarget(null)} width={720}>
          <ProfileForm
            row={editTarget}
            onSuccess={() => {
              setEditTarget(null);
              bumpRefresh();
            }}
            onCancel={() => setEditTarget(null)}
          />
        </Modal>
      )}

      {deleteTarget && (
        <Modal
          title="Delete Profile"
          onClose={() => setDeleteTarget(null)}
          width={400}
          footer={
            <>
              <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={handleDelete} loading={isDeleting}>
                Delete
              </Button>
            </>
          }
        >
          {deleteError && <Alert>{deleteError}</Alert>}
          <p>
            Are you sure you want to delete <strong>{rowLabel(deleteTarget)}</strong>?
          </p>
        </Modal>
      )}
    </>
  );
}
