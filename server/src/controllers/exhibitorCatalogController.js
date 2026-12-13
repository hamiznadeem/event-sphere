import { productImages } from "../middleware/uploadMiddleware.js";
import Exhibitor, {
  exhibitorLimits,
  productFields,
  staffFields,
} from "../models/Exhibitor.js";
import { rejectWrite } from "../services/applicationWrites.js";
import {
  cleanUpFailedImageWrite,
  removeImage,
  saveImage,
} from "../utils/imageFiles.js";
import { pickFields } from "../validators/exhibitorValidator.js";
import { saveExhibitor } from "./exhibitorController.js";

export function loadProduct(req, res, next) {
  const product = req.exhibitor.products.id(req.params.productId);
  if (!product) rejectWrite(404, "Product or service not found");
  req.product = product;
  return next();
}

export function getProducts(req, res) {
  const products = req.exhibitor.products.map((product) => product.toView());
  return res.json({
    success: true,
    message: "Products and services retrieved",
    data: { products },
  });
}

export async function addProduct(req, res) {
  const { exhibitor } = req;
  if (exhibitor.products.length >= exhibitorLimits.products)
    rejectWrite(409, "Product and service limit reached");
  exhibitor.products.push(pickFields(req.body, productFields));
  await saveExhibitor(exhibitor);
  return res.status(201).json({
    success: true,
    message: "Product or service added",
    data: { product: exhibitor.products.at(-1).toView() },
  });
}

export async function updateProduct(req, res) {
  const fields = pickFields(req.body, productFields);
  if (!Object.keys(fields).length)
    rejectWrite(400, "Provide a product field to update");
  req.product.set(fields);
  await saveExhibitor(req.exhibitor);
  return res.json({
    success: true,
    message: "Product or service updated",
    data: { product: req.product.toView() },
  });
}

export async function removeProduct(req, res) {
  req.exhibitor.products.pull(req.product._id);
  await saveExhibitor(req.exhibitor);
  await removeImage(productImages, req.product.image);
  return res.json({
    success: true,
    message: "Product or service removed",
    data: {},
  });
}

function updateProductImage(req, image) {
  return Exhibitor.findOneAndUpdate(
    {
      _id: req.exhibitor.id,
      user: req.user.id,
      "products._id": req.product.id,
    },
    { $set: { "products.$.image": image }, $inc: { __v: 1 } },
    { returnDocument: "before" },
  );
}

export async function setProductImage(req, res) {
  const image = await saveImage(productImages, req.file);
  let previous;
  try {
    previous = await updateProductImage(req, image);
  } catch (error) {
    await cleanUpFailedImageWrite(productImages, image, error);
    throw error;
  }
  if (!previous) {
    await removeImage(productImages, image);
    rejectWrite(404, "Product or service not found");
  }
  await removeImage(productImages, previous.products.id(req.product.id).image);
  return res.json({
    success: true,
    message: "Product image updated",
    data: { image },
  });
}

export async function removeProductImage(req, res) {
  const previous = await updateProductImage(req, null);
  if (!previous) rejectWrite(404, "Product or service not found");
  await removeImage(productImages, previous.products.id(req.product.id).image);
  return res.json({
    success: true,
    message: "Product image removed",
    data: { image: null },
  });
}

function checkStaffDuplicate(exhibitor, candidate, currentId) {
  const duplicate = exhibitor.staff.some((member) => {
    if (member.id === currentId) return false;
    if (candidate.email && candidate.email === member.email) return true;
    return (
      candidate.name.toLowerCase() === member.name.toLowerCase() &&
      candidate.designation.toLowerCase() === member.designation.toLowerCase()
    );
  });
  if (duplicate) rejectWrite(409, "This staff member is already listed");
}

export function getStaff(req, res) {
  const staff = req.exhibitor.staff.map((member) => member.toView());
  return res.json({
    success: true,
    message: "Staff retrieved",
    data: { staff },
  });
}

export async function addStaff(req, res) {
  const { exhibitor } = req;
  if (exhibitor.staff.length >= exhibitorLimits.staff)
    rejectWrite(409, "Staff limit reached");
  const fields = pickFields(req.body, staffFields);
  checkStaffDuplicate(exhibitor, fields);
  exhibitor.staff.push(fields);
  await saveExhibitor(exhibitor);
  return res.status(201).json({
    success: true,
    message: "Staff member added",
    data: { staffMember: exhibitor.staff.at(-1).toView() },
  });
}

export async function updateStaff(req, res) {
  const { exhibitor } = req;
  const member = exhibitor.staff.id(req.params.staffId);
  if (!member) rejectWrite(404, "Staff member not found");
  const fields = pickFields(req.body, staffFields);
  if (!Object.keys(fields).length)
    rejectWrite(400, "Provide a staff field to update");
  checkStaffDuplicate(exhibitor, { ...member.toView(), ...fields }, member.id);
  member.set(fields);
  await saveExhibitor(exhibitor);
  return res.json({
    success: true,
    message: "Staff member updated",
    data: { staffMember: member.toView() },
  });
}

export async function removeStaff(req, res) {
  const member = req.exhibitor.staff.id(req.params.staffId);
  if (!member) rejectWrite(404, "Staff member not found");
  req.exhibitor.staff.pull(member._id);
  await saveExhibitor(req.exhibitor);
  return res.json({ success: true, message: "Staff member removed", data: {} });
}
