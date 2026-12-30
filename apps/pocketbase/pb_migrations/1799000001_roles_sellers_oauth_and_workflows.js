/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  // 1. Users collection: 4 roles (user, seller, admin, superadmin), profile & status fields, Google OAuth2
  const users = app.findCollectionByNameOrId("users");

  const roleField = users.fields.getByName("role");
  if (roleField && roleField.type === "select") {
    roleField.values = ["user", "seller", "admin", "superadmin"];
    roleField.maxSelect = 1;
  } else {
    if (roleField) users.fields.removeByName("role");
    users.fields.add(new SelectField({
      name: "role",
      maxSelect: 1,
      values: ["user", "seller", "admin", "superadmin"],
    }));
  }

  if (!users.fields.getByName("phone")) {
    users.fields.add(new TextField({
      name: "phone",
      required: false,
      max: 40,
    }));
  }

  if (!users.fields.getByName("bio")) {
    users.fields.add(new TextField({
      name: "bio",
      required: false,
      max: 500,
    }));
  }

  if (!users.fields.getByName("suspended")) {
    users.fields.add(new BoolField({
      name: "suspended",
      required: false,
    }));
  }

  if (!users.fields.getByName("auth_provider")) {
    users.fields.add(new TextField({
      name: "auth_provider",
      required: false,
      max: 40,
    }));
  }

  users.listRule = '@request.auth.id != "" && (@request.auth.id = id || @request.auth.role = "admin" || @request.auth.role = "superadmin")';
  users.viewRule = '@request.auth.id != "" && (@request.auth.id = id || @request.auth.role = "admin" || @request.auth.role = "superadmin")';
  users.updateRule = '@request.auth.id != "" && ((@request.auth.id = id && @request.auth.suspended = false) || @request.auth.role = "admin" || @request.auth.role = "superadmin")';
  users.deleteRule = '@request.auth.id != "" && (@request.auth.role = "admin" || @request.auth.role = "superadmin")';

  users.oauth2 = users.oauth2 || {};
  users.oauth2.enabled = true;
  users.oauth2.mappedFields = {
    name: "name",
    username: "",
    avatarURL: "avatar",
  };

  const googleClientId = ($os.getenv("GOOGLE_OAUTH_CLIENT_ID") || "").trim();
  const googleClientSecret = ($os.getenv("GOOGLE_OAUTH_CLIENT_SECRET") || "").trim();
  if (googleClientId && googleClientSecret) {
    const existingProviders = Array.isArray(users.oauth2.providers) ? users.oauth2.providers : [];
    const others = existingProviders.filter((p) => p.name !== "google");
    others.push({
      name: "google",
      clientId: googleClientId,
      clientSecret: googleClientSecret,
    });
    users.oauth2.providers = others;
  }

  app.save(users);

  // 2. Properties collection: seller assignment, review workflow, deal status, external catalog compatibility
  const properties = app.findCollectionByNameOrId("properties");

  if (!properties.fields.getByName("assigned_seller")) {
    properties.fields.add(new TextField({
      name: "assigned_seller",
      required: false,
      max: 30,
    }));
  }

  if (!properties.fields.getByName("approval_status")) {
    properties.fields.add(new SelectField({
      name: "approval_status",
      maxSelect: 1,
      values: ["approved", "pending_review", "rejected"],
    }));
  }

  if (!properties.fields.getByName("deal_status")) {
    properties.fields.add(new SelectField({
      name: "deal_status",
      maxSelect: 1,
      values: ["available", "reserved", "sold", "rented"],
    }));
  }

  if (!properties.fields.getByName("location_address")) {
    properties.fields.add(new TextField({
      name: "location_address",
      required: false,
      max: 255,
    }));
  }

  if (!properties.fields.getByName("slug")) {
    properties.fields.add(new TextField({
      name: "slug",
      required: false,
      max: 255,
    }));
  }

  if (!properties.fields.getByName("external_id")) {
    properties.fields.add(new TextField({
      name: "external_id",
      required: false,
      max: 64,
    }));
  }

  if (!properties.fields.getByName("external_images")) {
    properties.fields.add(new JSONField({
      name: "external_images",
      required: false,
      maxSize: 262144,
    }));
  }

  if (!properties.fields.getByName("contact_whatsapp")) {
    properties.fields.add(new TextField({
      name: "contact_whatsapp",
      required: false,
      max: 30,
    }));
  }

  if (!properties.fields.getByName("review_notes")) {
    properties.fields.add(new TextField({
      name: "review_notes",
      required: false,
      max: 500,
    }));
  }

  properties.listRule = 'published = true || (@request.auth.id != "" && (userId = @request.auth.id || assigned_seller = @request.auth.id || @request.auth.role = "admin" || @request.auth.role = "superadmin"))';
  properties.viewRule = 'published = true || (@request.auth.id != "" && (userId = @request.auth.id || assigned_seller = @request.auth.id || @request.auth.role = "admin" || @request.auth.role = "superadmin"))';
  properties.createRule = '@request.auth.id != "" && @request.auth.suspended = false';
  properties.updateRule = '@request.auth.id != "" && @request.auth.suspended = false && (userId = @request.auth.id || assigned_seller = @request.auth.id || @request.auth.role = "admin" || @request.auth.role = "superadmin")';
  properties.deleteRule = '@request.auth.id != "" && @request.auth.suspended = false && (userId = @request.auth.id || @request.auth.role = "admin" || @request.auth.role = "superadmin")';

  app.save(properties);

  // 3. Reservations collection: seller routing & extended statuses
  const reservations = app.findCollectionByNameOrId("reservations");

  if (!reservations.fields.getByName("sellerId")) {
    reservations.fields.add(new TextField({
      name: "sellerId",
      required: false,
      max: 30,
    }));
  }

  if (!reservations.fields.getByName("property_title")) {
    reservations.fields.add(new TextField({
      name: "property_title",
      required: false,
      max: 255,
    }));
  }

  if (!reservations.fields.getByName("internal_notes")) {
    reservations.fields.add(new TextField({
      name: "internal_notes",
      required: false,
      max: 500,
    }));
  }

  const resStatus = reservations.fields.getByName("status");
  if (resStatus && resStatus.type === "select") {
    resStatus.values = ["pending", "confirmed", "completed", "cancelled"];
  }

  reservations.listRule = '@request.auth.id != "" && (userId = @request.auth.id || sellerId = @request.auth.id || @request.auth.role = "admin" || @request.auth.role = "superadmin")';
  reservations.viewRule = '@request.auth.id != "" && (userId = @request.auth.id || sellerId = @request.auth.id || @request.auth.role = "admin" || @request.auth.role = "superadmin")';
  reservations.updateRule = '@request.auth.id != "" && @request.auth.suspended = false && (sellerId = @request.auth.id || @request.auth.role = "admin" || @request.auth.role = "superadmin")';
  reservations.deleteRule = '@request.auth.id != "" && (userId = @request.auth.id || @request.auth.role = "admin" || @request.auth.role = "superadmin")';

  app.save(reservations);

  // 4. Payments rules: allow superadmin alongside admin
  try {
    const payments = app.findCollectionByNameOrId("payments");
    payments.deleteRule = '@request.auth.id != "" && (@request.auth.role = "admin" || @request.auth.role = "superadmin")';
    payments.listRule = '@request.auth.id != "" && (userId = @request.auth.id || @request.auth.role = "admin" || @request.auth.role = "superadmin")';
    payments.viewRule = '@request.auth.id != "" && (userId = @request.auth.id || @request.auth.role = "admin" || @request.auth.role = "superadmin")';
    app.save(payments);
  } catch {
    // Ignore if payments collection is absent
  }

  // 5. Activity Logs collection for internal process auditing (visible only to admin & superadmin)
  let hasLogs = true;
  try {
    app.findCollectionByNameOrId("activity_logs");
  } catch {
    hasLogs = false;
  }

  if (!hasLogs) {
    const activityLogs = new Collection({
      name: "activity_logs",
      type: "base",
      listRule: '@request.auth.id != "" && (@request.auth.role = "admin" || @request.auth.role = "superadmin")',
      viewRule: '@request.auth.id != "" && (@request.auth.role = "admin" || @request.auth.role = "superadmin")',
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        {
          name: "actor_id",
          type: "text",
          required: false,
          max: 40,
        },
        {
          name: "actor_name",
          type: "text",
          required: false,
          max: 120,
        },
        {
          name: "actor_role",
          type: "text",
          required: false,
          max: 30,
        },
        {
          name: "action",
          type: "text",
          required: true,
          max: 80,
        },
        {
          name: "entity_type",
          type: "text",
          required: true,
          max: 40,
        },
        {
          name: "entity_id",
          type: "text",
          required: false,
          max: 64,
        },
        {
          name: "summary",
          type: "text",
          required: false,
          max: 300,
        },
        {
          name: "metadata",
          type: "json",
          required: false,
          maxSize: 65536,
        },
        {
          name: "created",
          type: "autodate",
          onCreate: true,
          onUpdate: false,
        },
      ],
    });
    app.save(activityLogs);
  }

  // 6. Ensure an initial owner/superadmin account exists in `users` matching env credentials
  const ownerEmail = ($os.getenv("PB_OWNER_EMAIL") || $os.getenv("PB_SUPERUSER_EMAIL") || "").trim();
  const ownerPassword = ($os.getenv("PB_OWNER_PASSWORD") || $os.getenv("PB_SUPERUSER_PASSWORD") || "").trim();
  if (ownerEmail && ownerPassword && !ownerPassword.includes("replace-with")) {
    try {
      const existingOwner = app.findAuthRecordByEmail("users", ownerEmail);
      if (existingOwner && existingOwner.getString("role") !== "superadmin") {
        existingOwner.set("role", "superadmin");
        existingOwner.set("suspended", false);
        app.save(existingOwner);
      }
    } catch {
      const ownerRecord = new Record(users);
      ownerRecord.setEmail(ownerEmail);
      ownerRecord.setPassword(ownerPassword);
      ownerRecord.setVerified(true);
      ownerRecord.set("name", "Dueño Inmoraiz");
      ownerRecord.set("role", "superadmin");
      ownerRecord.set("suspended", false);
      ownerRecord.set("auth_provider", "email");
      app.save(ownerRecord);
    }
  }
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  const roleField = users.fields.getByName("role");
  if (roleField && roleField.type === "select") {
    roleField.values = ["user", "admin"];
  }
  ["phone", "bio", "suspended", "auth_provider"].forEach((name) => {
    if (users.fields.getByName(name)) users.fields.removeByName(name);
  });
  app.save(users);

  try {
    const logs = app.findCollectionByNameOrId("activity_logs");
    app.delete(logs);
  } catch {
    // ignore
  }
});
