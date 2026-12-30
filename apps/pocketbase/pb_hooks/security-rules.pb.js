/// <reference path="../pb_data/types.d.ts" />

// Prevent privilege escalation: non-superusers cannot self-assign or change role to 'admin'.
onRecordCreateRequest((e) => {
  if (!e.hasSuperuserAuth()) {
    e.record.set("role", "user");
  }
  e.next();
}, "users");

onRecordUpdateRequest((e) => {
  if (!e.hasSuperuserAuth()) {
    const isAdmin = e.auth && e.auth.getString("role") === "admin";
    if (!isAdmin) {
      const original = e.record.original();
      e.record.set("role", original.getString("role") || "user");
    }
  }
  e.next();
}, "users");

// Enforce server-side integrity on properties:
// - Ownership locked to the authenticated creator.
// - Only admins may mark a property as 'featured'.
// - When PAYMENTS_ENABLED === 'true', non-admins cannot force 'published = true'.
onRecordCreateRequest((e) => {
  if (!e.hasSuperuserAuth() && e.auth) {
    const isAdmin = e.auth.getString("role") === "admin";
    if (!isAdmin) {
      e.record.set("userId", e.auth.id);
      e.record.set("featured", false);
      const paymentsEnabled = $os.getenv("PAYMENTS_ENABLED") === "true";
      e.record.set("published", !paymentsEnabled);
    }
  }
  e.next();
}, "properties");

onRecordUpdateRequest((e) => {
  if (!e.hasSuperuserAuth() && e.auth) {
    const isAdmin = e.auth.getString("role") === "admin";
    if (!isAdmin) {
      const original = e.record.original();
      e.record.set("userId", original.getString("userId"));
      e.record.set("featured", original.getBool("featured"));
      if ($os.getenv("PAYMENTS_ENABLED") === "true") {
        e.record.set("published", original.getBool("published"));
      }
    }
  }
  e.next();
}, "properties");

// Force reservation status to 'pending' on public creation and tie userId if authenticated.
onRecordCreateRequest((e) => {
  if (!e.hasSuperuserAuth()) {
    e.record.set("status", "pending");
    if (e.auth) {
      e.record.set("userId", e.auth.id);
    } else {
      e.record.set("userId", "");
    }
  }
  e.next();
}, "reservations");

// Only admins/superusers may change a reservation status after creation.
onRecordUpdateRequest((e) => {
  if (!e.hasSuperuserAuth()) {
    const isAdmin = e.auth && e.auth.getString("role") === "admin";
    if (!isAdmin) {
      throw new ForbiddenError("Only administrators can update reservations");
    }
  }
  e.next();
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
