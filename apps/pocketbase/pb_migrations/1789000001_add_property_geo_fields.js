/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const properties = app.findCollectionByNameOrId("properties");

  if (!properties.fields.getByName("latitude")) {
    properties.fields.add(new NumberField({
      name: "latitude",
      required: false,
      min: -90,
      max: 90,
      onlyInt: false,
    }));
  }

  if (!properties.fields.getByName("longitude")) {
    properties.fields.add(new NumberField({
      name: "longitude",
      required: false,
      min: -180,
      max: 180,
      onlyInt: false,
    }));
  }

  if (!properties.fields.getByName("parking")) {
    properties.fields.add(new NumberField({
      name: "parking",
      required: false,
      min: 0,
      max: 50,
      onlyInt: true,
    }));
  }

  if (!properties.fields.getByName("amenities")) {
    properties.fields.add(new JSONField({
      name: "amenities",
      required: false,
      maxSize: 65536,
    }));
  }

  return app.save(properties);
}, (app) => {
  const properties = app.findCollectionByNameOrId("properties");
  ["latitude", "longitude", "parking", "amenities"].forEach((name) => {
    if (properties.fields.getByName(name)) {
      properties.fields.removeByName(name);
    }
  });
  return app.save(properties);
});
