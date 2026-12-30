/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const properties = app.findCollectionByNameOrId("properties");

  if (!properties.fields.getByName("location_state")) {
    properties.fields.add(new TextField({
      name: "location_state",
      required: false,
      max: 10,
    }));
  }

  if (!properties.fields.getByName("location_postal_code")) {
    properties.fields.add(new TextField({
      name: "location_postal_code",
      required: false,
      max: 20,
    }));
  }

  app.save(properties);
}, (app) => {
  const properties = app.findCollectionByNameOrId("properties");
  if (properties.fields.getByName("location_state")) {
    properties.fields.removeByName("location_state");
  }
  if (properties.fields.getByName("location_postal_code")) {
    properties.fields.removeByName("location_postal_code");
  }
  app.save(properties);
});
