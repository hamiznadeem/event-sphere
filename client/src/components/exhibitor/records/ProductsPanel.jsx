import RecordsHeader from "./RecordsHeader.jsx";
import {
  FiPackage,
  FiTag,
  FiGrid,
  FiLayers,
  FiAlignLeft,
  FiImage,
  FiChevronDown,
  FiEdit2,
  FiTrash2,
} from "react-icons/fi";
import { useEffect, useState } from "react";
import Alert from "../../common/Alert.jsx";
import Button from "../../common/Button.jsx";
import ConfirmDialog from "../../common/ConfirmDialog.jsx";
import EmptyState from "../../common/EmptyState.jsx";
import ErrorState from "../../common/ErrorState.jsx";
import FileUpload from "../../common/FileUpload.jsx";
import FormField from "../../common/FormField.jsx";
import Input from "../../common/Input.jsx";
import Loader from "../../common/Loader.jsx";
import Modal from "../../common/Modal.jsx";
import Select from "../../common/Select.jsx";
import Textarea from "../../common/Textarea.jsx";
import { getApiError } from "../../../services/api.js";
import {
  createProduct,
  deleteProduct,
  deleteProductImage,
  listProducts,
  productImageUrl,
  updateProduct,
  uploadProductImage,
} from "../../../services/exhibitorRecordsService.js";

const blank = { name: "", type: "product", description: "", category: "" };
const allowedImages = ["image/jpeg", "image/png", "image/webp"];

function ProductImage({ product }) {
  const [failed, setFailed] = useState(false);
  if (!product.image || failed) {
    return (
      <div
        role="img"
        aria-label={`${product.name}: image unavailable`}
        className="flex aspect-[3/2] items-center justify-center rounded-[26px] bg-surface-soft text-ink-muted"
      >
        <FiPackage size={32} aria-hidden="true" />
      </div>
    );
  }
  return (
    <img
      src={productImageUrl(product.image)}
      alt={product.name}
      onError={() => setFailed(true)}
      className="aspect-[3/2] w-full rounded-[26px] object-cover"
    />
  );
}

export default function ProductsPanel() {
  const [products, setProducts] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blank);
  const [fieldErrors, setFieldErrors] = useState({});
  const [removeId, setRemoveId] = useState("");
  const [pending, setPending] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [imageProductId, setImageProductId] = useState("");
  const [imageError, setImageError] = useState("");
  const [imageKey, setImageKey] = useState(0);

  async function refresh() {
    setProducts(await listProducts());
  }
  useEffect(() => {
    let active = true;
    listProducts()
      .then((records) => {
        if (active) setProducts(records);
      })
      .catch((failure) => {
        if (active) setLoadError(getApiError(failure).message);
      });
    return () => {
      active = false;
    };
  }, []);

  function openForm(product = null) {
    setEditing(product || "new");
    setForm(
      product
        ? {
            name: product.name,
            type: product.type,
            description: product.description,
            category: product.category || "",
          }
        : blank,
    );
    setFieldErrors({});
    setError("");
  }

  async function saveProduct(event) {
    event.preventDefault();
    setPending(true);
    setError("");
    setFieldErrors({});
    const fields = {
      name: form.name.trim(),
      type: form.type,
      description: form.description.trim(),
      category: form.category.trim() || null,
    };
    try {
      if (editing === "new") await createProduct(fields);
      else await updateProduct(editing.id, fields);
      await refresh();
      setEditing(null);
      setNotice(
        editing === "new"
          ? "Product or service added."
          : "Product or service updated.",
      );
    } catch (failure) {
      const result = getApiError(failure, [
        "name",
        "type",
        "description",
        "category",
      ]);
      setError(result.message);
      setFieldErrors(result.errors);
    } finally {
      setPending(false);
    }
  }

  async function removeProduct() {
    setPending(true);
    setError("");
    try {
      await deleteProduct(removeId);
      await refresh();
      setRemoveId("");
      setNotice("Product or service removed.");
    } catch (failure) {
      setError(getApiError(failure).message);
      setRemoveId("");
    } finally {
      setPending(false);
    }
  }

  async function saveImage(product) {
    if (!imageFile || imageError) {
      setImageError(imageError || "Choose a JPEG, PNG or WebP image.");
      return;
    }
    setPending(true);
    setError("");
    try {
      await uploadProductImage(product.id, imageFile.file);
      await refresh();
      setImageFile(null);
      setImageKey((current) => current + 1);
      setNotice("Product image updated.");
    } catch (failure) {
      setError(getApiError(failure).message);
    } finally {
      setPending(false);
    }
  }

  async function removeImage(product) {
    setPending(true);
    setError("");
    try {
      await deleteProductImage(product.id);
      await refresh();
      setNotice("Product image removed.");
    } catch (failure) {
      setError(getApiError(failure).message);
    } finally {
      setPending(false);
    }
  }

  if (loadError)
    return (
      <ErrorState
        message={loadError}
        onRetry={() => window.location.reload()}
      />
    );
  if (!products) return <Loader label="Loading products and services" />;

  return (
    <section
      className="space-y-4 wrap-anywhere"
      aria-label="Products and services"
    >
      <RecordsHeader
        title="Products & services"
        icon={FiPackage}
        tone="bg-[var(--tile-lime)]"
        count={products.length}
        limit={30}
        action="Add offering"
        onAdd={() => openForm()}
      >
        Showcase your products and services on your company profile.
      </RecordsHeader>
      {error && (
        <Alert tone="error" dynamic>
          {error}
        </Alert>
      )}
      {notice && (
        <Alert tone="success" dynamic>
          {notice}
        </Alert>
      )}
      {products.length === 0 ? (
        <EmptyState
          icon={<FiPackage />}
          title="No offerings yet"
          description="Add a product or service to your company profile."
        />
      ) : (
        <div className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {products.map((product) => (
            <article
              key={product.id}
              className="min-w-0 space-y-4 rounded-[32px] bg-surface p-2 pb-4"
            >
              <ProductImage
                key={product.image || product.id}
                product={product}
              />
              <div className="space-y-2 px-3">
                <p className="flex flex-wrap items-center gap-2 text-xs font-semibold capitalize text-ink-secondary">
                  <span className="rounded-full bg-[var(--tile-mint)] px-3 py-1 text-[var(--tile-text)]">
                    {product.type}
                  </span>
                  {product.category && (
                    <>
                      <FiTag aria-hidden="true" />
                      {product.category}
                    </>
                  )}
                </p>
                <h3 className="text-xl font-semibold text-ink">
                  {product.name}
                </h3>
                <p className="whitespace-pre-wrap text-sm text-ink-secondary">
                  {product.description}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 px-3">
                <Button
                  size="sm"
                  leadingIcon={<FiEdit2 aria-hidden="true" />}
                  className="rounded-full!"
                  variant="secondary"
                  onClick={() => openForm(product)}
                >
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="rounded-full! text-error!"
                  leadingIcon={<FiTrash2 aria-hidden="true" />}
                  onClick={() => setRemoveId(product.id)}
                >
                  Delete
                </Button>
              </div>
              <details className="group mx-3 border-t border-line pt-2">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                  <FiImage aria-hidden="true" />
                  {product.image ? "Manage image" : "Add image"}
                  <FiChevronDown
                    aria-hidden="true"
                    className="ml-auto group-open:rotate-180"
                  />
                </summary>
                <div className="account-form space-y-3 pb-2">
                  <FileUpload
                    labelIcon={FiImage}
                    key={`${product.id}-${imageKey}`}
                    label={
                      product.image
                        ? "Replace product image"
                        : "Add product image"
                    }
                    accept=".jpg,.jpeg,.png,.webp"
                    maxBytes={3 * 1024 * 1024}
                    error={imageProductId === product.id ? imageError : ""}
                    disabled={pending}
                    onChange={(chosen, sizeError) => {
                      setImageProductId(product.id);
                      const nextError =
                        sizeError ||
                        (!allowedImages.includes(chosen.type)
                          ? "Choose a JPEG, PNG or WebP image."
                          : "");
                      setImageError(nextError);
                      setImageFile(
                        nextError
                          ? null
                          : { file: chosen, productId: product.id },
                      );
                    }}
                  />
                  <p className="text-xs text-ink-secondary">
                    JPEG, PNG or WebP · Up to 3 MB
                  </p>
                  <div className="flex flex-wrap gap-2 [&>button]:rounded-full!">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={
                        !imageFile ||
                        imageFile.productId !== product.id ||
                        Boolean(imageError)
                      }
                      loading={pending}
                      onClick={() => saveImage(product)}
                    >
                      Upload image
                    </Button>
                    {product.image && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={pending}
                        onClick={() => removeImage(product)}
                      >
                        Remove image
                      </Button>
                    )}
                  </div>
                </div>
              </details>
            </article>
          ))}
        </div>
      )}
      <Modal
        className="max-w-lg! [&_button]:rounded-full!"
        open={Boolean(editing)}
        title={
          editing === "new"
            ? "Add product or service"
            : "Edit product or service"
        }
        onClose={() => {
          if (!pending) setEditing(null);
        }}
        footer={
          <>
            <Button
              variant="outline"
              disabled={pending}
              onClick={() => setEditing(null)}
            >
              Cancel
            </Button>
            <Button type="submit" form="product-form" loading={pending}>
              Save
            </Button>
          </>
        }
      >
        <form
          id="product-form"
          onSubmit={saveProduct}
          className="account-form space-y-4"
        >
          {error && (
            <Alert tone="error" dynamic>
              {error}
            </Alert>
          )}
          <FormField
            id="product-name"
            labelIcon={FiPackage}
            label="Name"
            required
            error={fieldErrors.name}
          >
            <Input
              placeholder="Product or service name"
              value={form.name}
              minLength={2}
              maxLength={120}
              onChange={(event) =>
                setForm({ ...form, name: event.target.value })
              }
            />
          </FormField>
          <FormField
            id="product-type"
            labelIcon={FiLayers}
            label="Type"
            required
            error={fieldErrors.type}
          >
            <Select
              value={form.type}
              options={[
                { value: "product", label: "Product" },
                { value: "service", label: "Service" },
              ]}
              onChange={(event) =>
                setForm({ ...form, type: event.target.value })
              }
            />
          </FormField>
          <FormField
            id="product-category"
            labelIcon={FiGrid}
            label="Category"
            error={fieldErrors.category}
          >
            <Input
              placeholder="e.g. Photography"
              value={form.category}
              maxLength={100}
              onChange={(event) =>
                setForm({ ...form, category: event.target.value })
              }
            />
          </FormField>
          <FormField
            id="product-description"
            labelIcon={FiAlignLeft}
            label="Description"
            required
            error={fieldErrors.description}
          >
            <Textarea
              placeholder="Describe what you offer"
              value={form.description}
              minLength={1}
              maxLength={1000}
              onChange={(event) =>
                setForm({ ...form, description: event.target.value })
              }
            />
          </FormField>
        </form>
      </Modal>
      <ConfirmDialog
        open={Boolean(removeId)}
        title="Delete offering?"
        description="This product or service and its image will be removed from your company profile."
        confirmLabel="Delete offering"
        destructive
        pending={pending}
        onCancel={() => setRemoveId("")}
        onConfirm={removeProduct}
      />
    </section>
  );
}
