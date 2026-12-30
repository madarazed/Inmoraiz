/// <reference path="../pb_data/types.d.ts" />

// Sync Google OAuth2 credentials from environment variables on server startup if provided.
onBootstrap((e) => {
  e.next();
  try {
    const clientId = ($os.getenv("GOOGLE_OAUTH_CLIENT_ID") || "").trim();
    const clientSecret = ($os.getenv("GOOGLE_OAUTH_CLIENT_SECRET") || "").trim();
    if (!clientId || !clientSecret) return;

    const users = $app.findCollectionByNameOrId("users");
    const existing = Array.isArray(users.oauth2 && users.oauth2.providers) ? users.oauth2.providers : [];
    const currentGoogle = existing.find((p) => p.name === "google");
    if (
      users.oauth2 &&
      users.oauth2.enabled &&
      currentGoogle &&
      currentGoogle.clientId === clientId &&
      currentGoogle.clientSecret === clientSecret
    ) {
      return;
    }

    users.oauth2 = users.oauth2 || {};
    users.oauth2.enabled = true;
    users.oauth2.mappedFields = {
      name: "name",
      username: "",
      avatarURL: "avatar",
    };
    const nextProviders = existing.filter((p) => p.name !== "google");
    nextProviders.push({
      name: "google",
      clientId,
      clientSecret,
    });
    users.oauth2.providers = nextProviders;
    $app.save(users);
  } catch (err) {
    console.warn("Google OAuth2 bootstrap sync skipped:", err);
  }
});

// Block suspended users from logging in or refreshing sessions.
onRecordAuthRequest((e) => {
  if (e.record && e.record.getBool("suspended")) {
    throw new ForbiddenError("Account suspended. Contact administration.");
  }
  e.next();
}, "users");

onRecordAuthRefreshRequest((e) => {
  if (e.record && e.record.getBool("suspended")) {
    throw new ForbiddenError("Account suspended. Contact administration.");
  }
  e.next();
}, "users");

// Ensure OAuth2 (Google) registrations always start as active end-users ('user').
onRecordAuthWithOAuth2Request((e) => {
  const { writeActivityLog } = require(`${__hooks}/rbac-helpers.js`);
  if (e.isNewRecord) {
    e.createData = e.createData || {};
    e.createData["role"] = "user";
    e.createData["suspended"] = false;
    e.createData["auth_provider"] = e.providerName || "google";
  } else if (e.record && e.record.getBool("suspended")) {
    throw new ForbiddenError("Account suspended. Contact administration.");
  }
  e.next();
  if (e.isNewRecord && e.record) {
    writeActivityLog(
      e.record,
      "user_registered_oauth",
      "user",
      e.record.id,
      `Registro con ${e.providerName || "google"}: ${e.record.getString("email")}`,
      { provider: e.providerName || "google" }
    );
  }
}, "users");

// Prevent privilege escalation on user creation:
// - Public signup always creates role='user' and suspended=false.
// - Admin/SuperAdmin can create 'user' or 'seller'; only SuperAdmin can create 'admin' or 'superadmin'.
onRecordCreateRequest((e) => {
  const { isSupervisorRole, writeActivityLog } = require(`${__hooks}/rbac-helpers.js`);
  if (!e.hasSuperuserAuth()) {
    const actorRole = e.auth ? e.auth.getString("role") : "";
    const requestedRole = e.record.getString("role") || "user";

    if (!isSupervisorRole(actorRole)) {
      e.record.set("role", "user");
      e.record.set("suspended", false);
      if (!e.record.getString("auth_provider")) {
        e.record.set("auth_provider", "email");
      }
    } else {
      if (actorRole === "admin" && (requestedRole === "admin" || requestedRole === "superadmin")) {
        e.record.set("role", "seller");
      }
      e.record.setVerified(true);
      e.record.setEmailVisibility(true);
      if (!e.record.getString("auth_provider")) {
        e.record.set("auth_provider", "email");
      }
    }
  }
  e.next();
  writeActivityLog(
    e.auth || e.record,
    "user_created",
    "user",
    e.record.id,
    `Usuario creado (${e.record.getString("role") || "user"}): ${e.record.getString("email")}`,
    { role: e.record.getString("role") || "user" }
  );
}, "users");

onRecordUpdateRequest((e) => {
  const { isSupervisorRole, writeActivityLog } = require(`${__hooks}/rbac-helpers.js`);
  const original = e.record.original();
  const prevRole = original.getString("role") || "user";
  const prevSuspended = original.getBool("suspended");

  if (!e.hasSuperuserAuth()) {
    const actorRole = e.auth ? e.auth.getString("role") : "";
    if (!isSupervisorRole(actorRole)) {
      e.record.set("role", prevRole);
      e.record.set("suspended", prevSuspended);
      e.record.set("auth_provider", original.getString("auth_provider") || "email");
    } else if (actorRole === "admin") {
      if (prevRole === "superadmin" || (prevRole === "admin" && e.auth.id !== e.record.id)) {
        throw new ForbiddenError("Only superadmin can modify administrator accounts");
      }
      const nextRole = e.record.getString("role") || prevRole;
      if (nextRole === "superadmin" || (nextRole === "admin" && prevRole !== "admin")) {
        throw new ForbiddenError("Only superadmin can assign administrator roles");
      }
    } else if (actorRole === "superadmin" && e.auth && e.auth.id === e.record.id) {
      e.record.set("role", "superadmin");
      e.record.set("suspended", false);
    }
  }

  e.next();

  const nextRole = e.record.getString("role") || "user";
  const nextSuspended = e.record.getBool("suspended");
  if (prevRole !== nextRole || prevSuspended !== nextSuspended) {
    writeActivityLog(
      e.auth,
      "user_updated",
      "user",
      e.record.id,
      `Usuario ${e.record.getString("email")}: rol ${prevRole} -> ${nextRole}${nextSuspended ? " (suspendido)" : ""}`,
      { prevRole, nextRole, suspended: nextSuspended }
    );
  }
}, "users");

// Enforce server-side integrity on properties across roles
onRecordCreateRequest((e) => {
  const { isSupervisorRole, writeActivityLog } = require(`${__hooks}/rbac-helpers.js`);
  if (!e.hasSuperuserAuth() && e.auth) {
    const actorRole = e.auth.getString("role") || "user";
    const paymentsEnabled = $os.getenv("PAYMENTS_ENABLED") === "true";

    if (isSupervisorRole(actorRole)) {
      if (!e.record.getString("userId")) e.record.set("userId", e.auth.id);
      if (!e.record.getString("approval_status")) e.record.set("approval_status", "approved");
      if (!e.record.getString("deal_status")) e.record.set("deal_status", "available");
    } else if (actorRole === "seller") {
      e.record.set("userId", e.auth.id);
      e.record.set("assigned_seller", e.auth.id);
      e.record.set("featured", false);
      e.record.set("approval_status", "approved");
      e.record.set("deal_status", "available");
      e.record.set("published", !paymentsEnabled);
    } else {
      e.record.set("userId", e.auth.id);
      e.record.set("assigned_seller", "");
      e.record.set("featured", false);
      e.record.set("approval_status", "pending_review");
      e.record.set("deal_status", "available");
      e.record.set("published", false);
    }
  }
  e.next();
  writeActivityLog(
    e.auth,
    "property_created",
    "property",
    e.record.id,
    `Propiedad creada: ${e.record.getString("title")} (${e.record.getString("approval_status") || "approved"})`,
    {
      approval_status: e.record.getString("approval_status"),
      published: e.record.getBool("published"),
      assigned_seller: e.record.getString("assigned_seller"),
    }
  );
}, "properties");

onRecordUpdateRequest((e) => {
  const { isSupervisorRole, writeActivityLog } = require(`${__hooks}/rbac-helpers.js`);
  const original = e.record.original();
  if (!e.hasSuperuserAuth() && e.auth) {
    const actorRole = e.auth.getString("role") || "user";
    if (!isSupervisorRole(actorRole)) {
      e.record.set("userId", original.getString("userId"));
      e.record.set("assigned_seller", original.getString("assigned_seller"));
      e.record.set("featured", original.getBool("featured"));
      e.record.set("approval_status", original.getString("approval_status") || "approved");
      e.record.set("review_notes", original.getString("review_notes"));

      if (actorRole !== "seller") {
        e.record.set("published", original.getBool("published"));
        e.record.set("deal_status", original.getString("deal_status") || "available");
      } else if ($os.getenv("PAYMENTS_ENABLED") === "true") {
        e.record.set("published", original.getBool("published"));
      }
    }
  }
  e.next();
  writeActivityLog(
    e.auth,
    "property_updated",
    "property",
    e.record.id,
    `Propiedad actualizada: ${e.record.getString("title")}`,
    {
      approval_status: e.record.getString("approval_status"),
      deal_status: e.record.getString("deal_status"),
      assigned_seller: e.record.getString("assigned_seller"),
      published: e.record.getBool("published"),
    }
  );
}, "properties");

onRecordDeleteRequest((e) => {
  const { writeActivityLog } = require(`${__hooks}/rbac-helpers.js`);
  const propId = e.record.id;
  const propTitle = e.record.getString("title");
  e.next();
  writeActivityLog(
    e.auth,
    "property_deleted",
    "property",
    propId,
    `Propiedad eliminada: ${propTitle}`,
    {}
  );
}, "properties");

// Force reservation status to 'pending' on public creation, tie userId and auto-assign sellerId from property.
onRecordCreateRequest((e) => {
  const { writeActivityLog } = require(`${__hooks}/rbac-helpers.js`);
  if (!e.hasSuperuserAuth()) {
    e.record.set("status", "pending");
    e.record.set("userId", e.auth ? e.auth.id : "");

    const propertyId = e.record.getString("propertyId");
    if (propertyId) {
      try {
        const prop = $app.findRecordById("properties", propertyId);
        if (prop) {
          e.record.set("sellerId", prop.getString("assigned_seller") || prop.getString("userId") || "");
          if (!e.record.getString("property_title")) {
            e.record.set("property_title", prop.getString("title") || "");
          }
        }
      } catch {
        // Fallback when reservation targets a static catalog property not yet in DB
      }
    }
  }
  e.next();
  writeActivityLog(
    e.auth,
    "reservation_created",
    "reservation",
    e.record.id,
    `Nueva visita solicitada por ${e.record.getString("visitor_name")}`,
    { propertyId: e.record.getString("propertyId"), sellerId: e.record.getString("sellerId") }
  );
}, "reservations");

// Allow supervisors and the assigned seller to update reservation status/notes.
onRecordUpdateRequest((e) => {
  const { isSupervisorRole, writeActivityLog } = require(`${__hooks}/rbac-helpers.js`);
  const original = e.record.original();
  if (!e.hasSuperuserAuth()) {
    const actorRole = e.auth ? e.auth.getString("role") : "";
    const isSupervisor = isSupervisorRole(actorRole);
    let isAssignedSeller = false;

    if (e.auth && actorRole === "seller") {
      if (original.getString("sellerId") === e.auth.id) {
        isAssignedSeller = true;
      } else {
        try {
          const prop = $app.findRecordById("properties", original.getString("propertyId"));
          if (prop && (prop.getString("assigned_seller") === e.auth.id || prop.getString("userId") === e.auth.id)) {
            isAssignedSeller = true;
          }
        } catch {
          isAssignedSeller = false;
        }
      }
    }

    if (!isSupervisor && !isAssignedSeller) {
      throw new ForbiddenError("Only administrators or the assigned seller can update reservations");
    }

    if (!isSupervisor) {
      e.record.set("userId", original.getString("userId"));
      e.record.set("propertyId", original.getString("propertyId"));
      e.record.set("sellerId", original.getString("sellerId"));
    }
  }
  e.next();
  writeActivityLog(
    e.auth,
    "reservation_updated",
    "reservation",
    e.record.id,
    `Reserva ${e.record.getString("visitor_name")}: ${original.getString("status")} -> ${e.record.getString("status")}`,
    { status: e.record.getString("status") }
  );
}, "reservations");

// Payments are created and updated exclusively by apps/api using a superuser token.
onRecordCreateRequest((e) => {
  if (!e.hasSuperuserAuth()) {
    throw new ForbiddenError("Direct payment creation is not allowed");
  }
  e.next();
}, "payments");

onRecordUpdateRequest((e) => {
  if (!e.hasSuperuserAuth()) {
    throw new ForbiddenError("Direct payment modification is not allowed");
  }
  e.next();
}, "payments");
