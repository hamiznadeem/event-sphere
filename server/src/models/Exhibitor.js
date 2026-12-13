import mongoose from "mongoose";

export const companyTextLimits = {
  companyName: [2, 120],
  companyDescription: [1, 3000],
  industry: [2, 100],
  address: [2, 240],
  city: [2, 100],
  country: [2, 100],
};
export const productTextLimits = {
  name: [2, 120],
  description: [1, 1000],
  category: [1, 100],
};
export const staffTextLimits = { name: [2, 100], designation: [2, 100] };
export const companyFields = [
  ...Object.keys(companyTextLimits),
  "website",
  "businessEmail",
  "businessPhone",
];
export const productFields = [...Object.keys(productTextLimits), "type"];
export const staffFields = [...Object.keys(staffTextLimits), "email", "phone"];
export const documentTypes = [
  "business-registration",
  "company-profile",
  "business-certificate",
  "other",
];
export const productTypes = ["product", "service"];
export const exhibitorLimits = { documents: 10, products: 30, staff: 20 };

export function isWebsite(value) {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return (
    ["http:", "https:"].includes(url.protocol) && !url.username && !url.password
  );
}

export function isBusinessPhone(value) {
  return (
    /^\+?[0-9][0-9 ()-]*[0-9]$/.test(value) &&
    /^\d{7,15}$/.test(value.replace(/\D/g, ""))
  );
}

function textFields(limits, optional = []) {
  return Object.fromEntries(
    Object.entries(limits).map(([field, [minlength, maxlength]]) => [
      field,
      {
        type: String,
        required: !optional.includes(field),
        trim: true,
        minlength,
        maxlength,
      },
    ]),
  );
}

const email = {
  type: String,
  trim: true,
  lowercase: true,
  maxlength: 254,
  match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
};
const phone = {
  type: String,
  trim: true,
  maxlength: 40,
  validate: (value) =>
    value === null || value === undefined || isBusinessPhone(value),
};

const documentSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 120,
  },
  documentType: { type: String, required: true, enum: documentTypes },
  originalName: { type: String, required: true, maxlength: 255 },
  storedName: { type: String, required: true },
  mimeType: {
    type: String,
    required: true,
    enum: ["application/pdf", "image/jpeg", "image/png"],
  },
  size: { type: Number, required: true, min: 1, max: 5 * 1024 * 1024 },
  uploadedAt: { type: Date, default: Date.now },
});

const productSchema = new mongoose.Schema(
  {
    ...textFields(productTextLimits, ["category"]),
    type: { type: String, required: true, enum: productTypes },
    image: String,
  },
  { timestamps: true },
);

const staffSchema = new mongoose.Schema(
  {
    ...textFields(staffTextLimits),
    email,
    phone,
  },
  { timestamps: true },
);

function limitedArray(schema, limit) {
  return {
    type: [schema],
    default: [],
    validate: (items) => items.length <= limit,
  };
}

const exhibitorSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      immutable: true,
    },
    ...textFields(companyTextLimits),
    website: {
      type: String,
      trim: true,
      maxlength: 300,
      validate: (value) =>
        value === null || value === undefined || isWebsite(value),
    },
    businessEmail: { ...email, required: true },
    businessPhone: { ...phone, required: true },
    logo: String,
    documents: limitedArray(documentSchema, exhibitorLimits.documents),
    products: limitedArray(productSchema, exhibitorLimits.products),
    staff: limitedArray(staffSchema, exhibitorLimits.staff),
  },
  { timestamps: true, optimisticConcurrency: true },
);

exhibitorSchema.index({ companyName: 1, _id: 1 });
exhibitorSchema.index({ logo: 1 }, { sparse: true });
exhibitorSchema.index({ "products.image": 1 }, { sparse: true });

documentSchema.methods.toView = function () {
  const { id, title, documentType, originalName, mimeType, size, uploadedAt } =
    this;
  return { id, title, documentType, originalName, mimeType, size, uploadedAt };
};

productSchema.methods.toView = function () {
  const { id, name, description, category, type, image, createdAt, updatedAt } =
    this;
  return {
    id,
    name,
    description,
    category: category ?? null,
    type,
    image: image ?? null,
    createdAt,
    updatedAt,
  };
};

staffSchema.methods.toView = function () {
  const { id, name, designation, email, phone, createdAt, updatedAt } = this;
  return {
    id,
    name,
    designation,
    email: email ?? null,
    phone: phone ?? null,
    createdAt,
    updatedAt,
  };
};

exhibitorSchema.methods.toSummary = function () {
  const { id, companyName, industry, city, country, logo } = this;
  return { id, companyName, industry, city, country, logo: logo ?? null };
};

exhibitorSchema.methods.toPublic = function () {
  return {
    ...this.toSummary(),
    companyDescription: this.companyDescription,
    website: this.website ?? null,
    products: this.products.map((product) => product.toView()),
  };
};

exhibitorSchema.methods.toProfile = function () {
  return {
    ...this.toPublic(),
    businessEmail: this.businessEmail,
    businessPhone: this.businessPhone,
    address: this.address,
    documents: this.documents.map((document) => document.toView()),
    staff: this.staff.map((member) => member.toView()),
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

exhibitorSchema.methods.toAdmin = function () {
  const profile = this.toProfile();
  return {
    ...profile,
    staff: profile.staff.map(({ id, name, designation }) => ({
      id,
      name,
      designation,
    })),
  };
};

export default mongoose.model("Exhibitor", exhibitorSchema);
