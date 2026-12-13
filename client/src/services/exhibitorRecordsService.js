import api from "./api.js";

const profile = "/exhibitors/profile";

export function productImageUrl(path) {
  return path
    ? new URL(path, new URL(api.defaults.baseURL).origin).toString()
    : "";
}

export async function listDocuments() {
  return (await api.get(`${profile}/documents`)).data.data.documents;
}

export async function uploadDocument({ title, documentType, file }) {
  const form = new FormData();
  form.append("title", title);
  form.append("documentType", documentType);
  form.append("document", file);
  return (await api.post(`${profile}/documents`, form)).data.data.document;
}

export async function downloadDocument(id) {
  return (
    await api.get(`${profile}/documents/${id}/download`, {
      responseType: "blob",
    })
  ).data;
}

export async function deleteDocument(id) {
  await api.delete(`${profile}/documents/${id}`);
}

export async function listProducts() {
  return (await api.get(`${profile}/products`)).data.data.products;
}

export async function createProduct(fields) {
  return (await api.post(`${profile}/products`, fields)).data.data.product;
}

export async function updateProduct(id, fields) {
  return (await api.patch(`${profile}/products/${id}`, fields)).data.data
    .product;
}

export async function deleteProduct(id) {
  await api.delete(`${profile}/products/${id}`);
}

export async function uploadProductImage(id, file) {
  const form = new FormData();
  form.append("image", file);
  return (await api.patch(`${profile}/products/${id}/image`, form)).data.data
    .image;
}

export async function deleteProductImage(id) {
  await api.delete(`${profile}/products/${id}/image`);
}

export async function listStaff() {
  return (await api.get(`${profile}/staff`)).data.data.staff;
}

export async function createStaff(fields) {
  return (await api.post(`${profile}/staff`, fields)).data.data.staffMember;
}

export async function updateStaff(id, fields) {
  return (await api.patch(`${profile}/staff/${id}`, fields)).data.data
    .staffMember;
}

export async function deleteStaff(id) {
  await api.delete(`${profile}/staff/${id}`);
}
