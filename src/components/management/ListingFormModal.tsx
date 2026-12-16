"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { PublicSupplierProductDto } from "@/modules/dropshipping/types";
import {
  MAX_LISTING_IMAGES,
  type ManagementItemSource,
  type PublicCatalogListingDto,
  type PublicInternalProductDto,
} from "@/modules/management/types";

interface SelectableVariantDraft {
  variantId: string;
  variantSku: string;
  label: string;
  effectiveCostPrice: number;
  effectiveExtraCost: number;
  inStock: boolean;
  stockDisplay?: string;
}

interface SelectableProductDraft {
  sourceType: ManagementItemSource;
  sourceKey: string;
  id: string;
  sku: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  costPrice: number;
  extraCost: number;
  brand: string | null;
  ncm: string | null;
  weightKg: number | null;
  heightCm: number | null;
  widthCm: number | null;
  lengthCm: number | null;
  supplierName?: string;
  isSavedInMyListings?: boolean;
  updatedAt: string;
  variants: SelectableVariantDraft[];
}

interface KitItemDraft {
  localKey: string;
  product: SelectableProductDraft;
  variantId: string | null;
  quantity: number;
}

interface VariationOfferDraft {
  variantId: string;
  variantSku: string;
  label: string;
  effectiveCost: number;
  selected: boolean;
  salePrice: string;
  stockQuantity: string;
  inStock: boolean;
  stockDisplay?: string;
}

interface ListingFormModalProps {
  listing: PublicCatalogListingDto | null;
  availableProducts: PublicInternalProductDto[];
  availableDropshippingProducts?: PublicSupplierProductDto[];
  preselectedDropshippingProductId?: string | null;
  onClose: () => void;
  onSaved: (listing: PublicCatalogListingDto, isEdit: boolean) => void;
}

function toStr(val: number | null | undefined): string {
  return val === null || val === undefined ? "" : String(val);
}

function formatBrl(value: number): string {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function fromOwnProduct(
  p: PublicInternalProductDto
): SelectableProductDraft {
  return {
    sourceType: "OWN",
    sourceKey: `OWN:${p.id}`,
    id: p.id,
    sku: p.internalSku,
    title: p.title,
    description: null,
    imageUrl: p.imageUrl,
    costPrice: p.costPrice,
    extraCost: p.extraCost,
    brand: p.brand,
    ncm: p.ncm,
    weightKg: p.weightKg,
    heightCm: p.heightCm,
    widthCm: p.widthCm,
    lengthCm: p.lengthCm,
    updatedAt: p.updatedAt,
    variants: p.variants.map((v) => ({
      variantId: v.id,
      variantSku: v.variantSku,
      label: v.label,
      effectiveCostPrice: v.effectiveCostPrice,
      effectiveExtraCost: v.effectiveExtraCost,
      inStock: true,
    })),
  };
}

function fromDropshippingProduct(
  p: PublicSupplierProductDto
): SelectableProductDraft {
  return {
    sourceType: "DROPSHIPPING",
    sourceKey: `DROPSHIPPING:${p.id}`,
    id: p.id,
    sku: p.supplierSku,
    title: p.title,
    description: p.description,
    imageUrl: p.mainImageUrl ?? p.imageUrls[0] ?? null,
    costPrice: p.baseCostPrice,
    extraCost: 0,
    brand: p.brand,
    ncm: p.ncm,
    weightKg: p.weightKg,
    heightCm: p.heightCm,
    widthCm: p.widthCm,
    lengthCm: p.lengthCm,
    supplierName: p.supplierName,
    isSavedInMyListings: p.isSavedInMyListings,
    updatedAt: p.updatedAt,
    variants: p.variants.map((v) => ({
      variantId: v.id,
      variantSku: v.variantSku,
      label: v.variantName,
      effectiveCostPrice: v.costPrice,
      effectiveExtraCost: 0,
      inStock: v.inStock,
      stockDisplay: v.stockDisplay,
    })),
  };
}

function makeStubProduct(
  lp: PublicCatalogListingDto["linkedProducts"][number]
): SelectableProductDraft {
  const variantId = lp.supplierVariantId ?? lp.productVariantId;
  return {
    sourceType: lp.sourceType,
    sourceKey: `${lp.sourceType}:${lp.id}`,
    id: lp.id,
    sku: lp.internalSku ?? "SKU",
    title: lp.title,
    description: lp.description ?? null,
    imageUrl: lp.imageUrl,
    costPrice: lp.costPrice,
    extraCost: lp.extraCost,
    brand: lp.brand,
    ncm: lp.ncm,
    weightKg: lp.weightKg,
    heightCm: lp.heightCm,
    widthCm: lp.widthCm,
    lengthCm: lp.lengthCm,
    updatedAt: "",
    variants: variantId
      ? [
          {
            variantId,
            variantSku: lp.variantSku ?? "VAR",
            label: lp.variantLabel ?? "Variação",
            effectiveCostPrice: lp.costPrice,
            effectiveExtraCost: lp.extraCost,
            inStock: true,
          },
        ]
      : [],
  };
}

export function ListingFormModal({
  listing,
  availableProducts,
  availableDropshippingProducts = [],
  preselectedDropshippingProductId = null,
  onClose,
  onSaved,
}: ListingFormModalProps) {
  const isEdit = Boolean(listing);

  const ownSelectable = useMemo(
    () => availableProducts.map(fromOwnProduct),
    [availableProducts]
  );
  const dropSelectable = useMemo(
    () => availableDropshippingProducts.map(fromDropshippingProduct),
    [availableDropshippingProducts]
  );

  const productsBySourceKey = useMemo(() => {
    const map = new Map<string, SelectableProductDraft>();
    for (const p of ownSelectable) map.set(p.sourceKey, p);
    for (const p of dropSelectable) map.set(p.sourceKey, p);
    return map;
  }, [ownSelectable, dropSelectable]);

  const preselectedDropProduct = useMemo(() => {
    if (listing || !preselectedDropshippingProductId) return null;
    return (
      productsBySourceKey.get(
        `DROPSHIPPING:${preselectedDropshippingProductId}`
      ) ?? null
    );
  }, [listing, preselectedDropshippingProductId, productsBySourceKey]);

  const [sourceTab, setSourceTab] = useState<ManagementItemSource>(() => {
    if (preselectedDropProduct) return "DROPSHIPPING";
    if (listing?.linkedProducts.some((lp) => lp.sourceType === "DROPSHIPPING")) {
      return "DROPSHIPPING";
    }
    return "OWN";
  });
  const [productFilter, setProductFilter] = useState("");

  // Estado inicial de modo (unitário vs kit)
  const [isKit, setIsKit] = useState<boolean>(() => listing?.isKit ?? false);

  // Produto único selecionado (quando !isKit)
  const [singleProduct, setSingleProduct] =
    useState<SelectableProductDraft | null>(() => {
      if (preselectedDropProduct) return preselectedDropProduct;
      if (!listing || listing.isKit || listing.linkedProducts.length === 0) {
        return null;
      }
      const first = listing.linkedProducts[0];
      return (
        productsBySourceKey.get(`${first.sourceType}:${first.id}`) ??
        makeStubProduct(first)
      );
    });

  // Ofertas por variação quando produto único tem variações (2a)
  const [variationOffers, setVariationOffers] = useState<VariationOfferDraft[]>(
    () => {
      if (preselectedDropProduct) {
        return preselectedDropProduct.variants.map((v) => ({
          variantId: v.variantId,
          variantSku: v.variantSku,
          label: v.label,
          effectiveCost: v.effectiveCostPrice + v.effectiveExtraCost,
          selected: v.inStock,
          salePrice: "",
          stockQuantity: "0",
          inStock: v.inStock,
          stockDisplay: v.stockDisplay,
        }));
      }
      if (!listing || listing.isKit || listing.linkedProducts.length === 0) {
        return [];
      }
      const first = listing.linkedProducts[0];
      const prod =
        productsBySourceKey.get(`${first.sourceType}:${first.id}`) ??
        makeStubProduct(first);
      if (prod.variants.length === 0) return [];

      const existingByVarId = new Map(
        listing.linkedProducts
          .map((lp) => ({
            varId: lp.supplierVariantId ?? lp.productVariantId,
            lp,
          }))
          .filter(
            (entry): entry is { varId: string; lp: typeof first } =>
              Boolean(entry.varId)
          )
          .map((entry) => [entry.varId, entry.lp])
      );

      return prod.variants.map((v) => {
        const matched = existingByVarId.get(v.variantId);
        return {
          variantId: v.variantId,
          variantSku: v.variantSku,
          label: v.label,
          effectiveCost: v.effectiveCostPrice + v.effectiveExtraCost,
          selected: Boolean(matched),
          salePrice:
            matched?.salePrice !== null && matched?.salePrice !== undefined
              ? String(matched.salePrice)
              : String(listing.salePrice),
          stockQuantity:
            matched?.stockQuantity !== null &&
            matched?.stockQuantity !== undefined
              ? String(matched.stockQuantity)
              : String(listing.stockQuantity),
          inStock: v.inStock,
          stockDisplay: v.stockDisplay,
        };
      });
    }
  );

  // Itens do Kit (quando isKit === true)
  const [kitItems, setKitItems] = useState<KitItemDraft[]>(() => {
    if (!listing || !listing.isKit) return [];
    return listing.linkedProducts.map((lp, idx) => ({
      localKey: `kit-init-${idx}-${lp.sourceType}-${lp.id}-${
        lp.supplierVariantId ?? lp.productVariantId ?? "none"
      }`,
      product:
        productsBySourceKey.get(`${lp.sourceType}:${lp.id}`) ??
        makeStubProduct(lp),
      variantId: lp.supplierVariantId ?? lp.productVariantId,
      quantity: lp.quantity,
    }));
  });

  const [bulkPrice, setBulkPrice] = useState("");
  const [bulkStock, setBulkStock] = useState("");

  // Galeria de até 8 imagens (4b — sem herança automática do Produto)
  const [imageUrls, setImageUrls] = useState<string[]>(
    () => listing?.imageUrls ?? []
  );
  const [pendingImageUrl, setPendingImageUrl] = useState("");

  const [title, setTitle] = useState(
    () => listing?.title ?? preselectedDropProduct?.title ?? ""
  );
  const [description, setDescription] = useState(
    () => listing?.description ?? preselectedDropProduct?.description ?? ""
  );
  const [salePrice, setSalePrice] = useState(
    listing ? String(listing.salePrice) : ""
  );
  const [stockQuantity, setStockQuantity] = useState(
    listing ? String(listing.stockQuantity) : "0"
  );
  const [brand, setBrand] = useState(
    () => listing?.brand ?? preselectedDropProduct?.brand ?? ""
  );
  const [ncm, setNcm] = useState(
    () => listing?.ncm ?? preselectedDropProduct?.ncm ?? ""
  );
  const [weightKg, setWeightKg] = useState(() =>
    toStr(listing?.weightKg ?? preselectedDropProduct?.weightKg)
  );
  const [heightCm, setHeightCm] = useState(() =>
    toStr(listing?.heightCm ?? preselectedDropProduct?.heightCm)
  );
  const [widthCm, setWidthCm] = useState(() =>
    toStr(listing?.widthCm ?? preselectedDropProduct?.widthCm)
  );
  const [lengthCm, setLengthCm] = useState(() =>
    toStr(listing?.lengthCm ?? preselectedDropProduct?.lengthCm)
  );
  const [syncSingleProductAttributes, setSyncSingleProductAttributes] =
    useState(false);

  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Mantém variações atualizadas caso a lista de produtos seja recarregada ao abrir o modal
  useEffect(() => {
    if (isKit || !singleProduct) return;
    const fresh = productsBySourceKey.get(singleProduct.sourceKey);
    if (!fresh) return;
    if (
      fresh.updatedAt !== singleProduct.updatedAt ||
      fresh.variants.length !== singleProduct.variants.length
    ) {
      setSingleProduct(fresh);
      const existingByVarId = new Map(
        variationOffers.map((vo) => [vo.variantId, vo])
      );
      setVariationOffers(
        fresh.variants.map((v) => {
          const prevVo = existingByVarId.get(v.variantId);
          return (
            prevVo ?? {
              variantId: v.variantId,
              variantSku: v.variantSku,
              label: v.label,
              effectiveCost: v.effectiveCostPrice + v.effectiveExtraCost,
              selected: !listing && v.inStock,
              salePrice: salePrice || "",
              stockQuantity: stockQuantity || "0",
              inStock: v.inStock,
              stockDisplay: v.stockDisplay,
            }
          );
        })
      );
    }
  }, [
    productsBySourceKey,
    isKit,
    singleProduct,
    variationOffers,
    listing,
    salePrice,
    stockQuantity,
  ]);

  const hasSingleProductWithVariants =
    !isKit && singleProduct !== null && singleProduct.variants.length > 0;
  const isSingleProductInheritance = !isKit && singleProduct !== null;

  const activeSourceList =
    sourceTab === "OWN" ? ownSelectable : dropSelectable;

  // Produto NUNCA some da lista de escolha ao ser adicionado!
  const filteredProducts = useMemo(() => {
    const q = productFilter.trim().toLowerCase();
    return activeSourceList.filter((p) => {
      if (!q) return true;
      if (
        p.sku.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        (p.supplierName && p.supplierName.toLowerCase().includes(q))
      ) {
        return true;
      }
      return p.variants.some(
        (v) =>
          v.variantSku.toLowerCase().includes(q) ||
          v.label.toLowerCase().includes(q)
      );
    });
  }, [activeSourceList, productFilter]);

  const totalCost = useMemo(() => {
    if (!isKit) {
      if (!singleProduct) return 0;
      if (variationOffers.length > 0) {
        const selected = variationOffers.filter((v) => v.selected);
        if (selected.length === 0) return 0;
        return (
          Math.round(
            Math.min(...selected.map((v) => v.effectiveCost)) * 100
          ) / 100
        );
      }
      return (
        Math.round((singleProduct.costPrice + singleProduct.extraCost) * 100) /
        100
      );
    }

    return (
      Math.round(
        kitItems.reduce((acc, item) => {
          const variant = item.variantId
            ? item.product.variants.find((v) => v.variantId === item.variantId)
            : undefined;
          const cost = variant
            ? variant.effectiveCostPrice + variant.effectiveExtraCost
            : item.product.costPrice + item.product.extraCost;
          return acc + cost * item.quantity;
        }, 0) * 100
      ) / 100
    );
  }, [isKit, singleProduct, variationOffers, kitItems]);

  function applyInheritanceFromSingle(prod: SelectableProductDraft) {
    if (!title.trim()) setTitle(prod.title);
    if (
      prod.sourceType === "DROPSHIPPING" &&
      !description.trim() &&
      prod.description
    ) {
      setDescription(prod.description);
    }
    setBrand(prod.brand ?? "");
    setNcm(prod.ncm ?? "");
    setWeightKg(toStr(prod.weightKg));
    setHeightCm(toStr(prod.heightCm));
    setWidthCm(toStr(prod.widthCm));
    setLengthCm(toStr(prod.lengthCm));
  }

  function buildOffersForProduct(
    prod: SelectableProductDraft
  ): VariationOfferDraft[] {
    return prod.variants.map((v) => ({
      variantId: v.variantId,
      variantSku: v.variantSku,
      label: v.label,
      effectiveCost: v.effectiveCostPrice + v.effectiveExtraCost,
      selected: prod.sourceType === "DROPSHIPPING" ? v.inStock : true,
      salePrice: salePrice || "",
      stockQuantity: stockQuantity || "0",
      inStock: v.inStock,
      stockDisplay: v.stockDisplay,
    }));
  }

  function handleAddProduct(prod: SelectableProductDraft) {
    setErrorMsg(null);

    // 1º produto adicionado e ainda não está em modo Kit
    if (!isKit && !singleProduct) {
      setSingleProduct(prod);
      setVariationOffers(buildOffersForProduct(prod));
      applyInheritanceFromSingle(prod);
      return;
    }

    // Já havia 1 produto e o usuário adicionou mais um -> promove para Kit!
    if (!isKit && singleProduct) {
      const firstItems: KitItemDraft[] = [];
      if (singleProduct.variants.length > 0) {
        const selectedVars = variationOffers.filter((v) => v.selected);
        if (selectedVars.length > 0) {
          for (const sv of selectedVars) {
            firstItems.push({
              localKey: `kit-${Date.now()}-${Math.random()}`,
              product: singleProduct,
              variantId: sv.variantId,
              quantity: 1,
            });
          }
        } else {
          firstItems.push({
            localKey: `kit-${Date.now()}-${Math.random()}`,
            product: singleProduct,
            variantId: singleProduct.variants[0].variantId,
            quantity: 1,
          });
        }
      } else {
        firstItems.push({
          localKey: `kit-${Date.now()}-${Math.random()}`,
          product: singleProduct,
          variantId: null,
          quantity: 1,
        });
      }

      const nextVariantId =
        prod.variants.length > 0
          ? prod.variants.find(
              (v) => !firstItems.some((fi) => fi.variantId === v.variantId)
            )?.variantId ?? prod.variants[0].variantId
          : null;

      setIsKit(true);
      setSingleProduct(null);
      setVariationOffers([]);
      setKitItems([
        ...firstItems,
        {
          localKey: `kit-${Date.now()}-${Math.random()}`,
          product: prod,
          variantId: nextVariantId,
          quantity: 1,
        },
      ]);
      // Em Kit, limpa características herdadas para o usuário preencher as do Kit
      setBrand("");
      setNcm("");
      setWeightKg("");
      setHeightCm("");
      setWidthCm("");
      setLengthCm("");
      setSyncSingleProductAttributes(false);
      return;
    }

    // Já está em modo Kit: adiciona nova linha (permitindo o mesmo produto com variação diferente!)
    const nextVariantId =
      prod.variants.length > 0
        ? prod.variants.find(
            (v) => !kitItems.some((ki) => ki.variantId === v.variantId)
          )?.variantId ?? prod.variants[0].variantId
        : null;

    setKitItems((prev) => [
      ...prev,
      {
        localKey: `kit-${Date.now()}-${Math.random()}`,
        product: prod,
        variantId: nextVariantId,
        quantity: 1,
      },
    ]);
  }

  function handleRemoveKitItem(localKey: string) {
    setKitItems((prev) => prev.filter((item) => item.localKey !== localKey));
  }

  const allVariationsSelected =
    variationOffers.length > 0 && variationOffers.every((v) => v.selected);

  function handleToggleAllVariations(checked: boolean) {
    setVariationOffers((prev) =>
      prev.map((v) => ({ ...v, selected: checked }))
    );
  }

  function handleApplyBulkToVariations() {
    setVariationOffers((prev) =>
      prev.map((v) =>
        v.selected
          ? {
              ...v,
              ...(bulkPrice.trim() ? { salePrice: bulkPrice.trim() } : {}),
              ...(bulkStock.trim() ? { stockQuantity: bulkStock.trim() } : {}),
            }
          : v
      )
    );
  }

  function handleAddImageUrl() {
    const trimmed = pendingImageUrl.trim();
    if (!trimmed) return;
    if (imageUrls.length >= MAX_LISTING_IMAGES) {
      setErrorMsg(
        `Cada anúncio aceita no máximo ${MAX_LISTING_IMAGES} imagens.`
      );
      return;
    }
    setErrorMsg(null);
    setImageUrls((prev) => [...prev, trimmed]);
    setPendingImageUrl("");
  }

  async function handleFilesUpload(fileList: FileList | null) {
    if (!fileList || fileList.length === 0 || isUploading) return;
    const remainingSlots = MAX_LISTING_IMAGES - imageUrls.length;
    if (remainingSlots <= 0) {
      setErrorMsg(`Limite de ${MAX_LISTING_IMAGES} imagens atingido.`);
      return;
    }

    const files = Array.from(fileList).slice(0, remainingSlots);
    setErrorMsg(null);
    setIsUploading(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const formData = new FormData();
        formData.append("file", file);
        const res = await fetch("/api/management/uploads/image", {
          method: "POST",
          body: formData,
        });
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data?.error?.message ?? "Falha ao enviar imagem.");
          break;
        }
        uploadedUrls.push(data.url as string);
      }
      if (uploadedUrls.length > 0) {
        setImageUrls((prev) =>
          [...prev, ...uploadedUrls].slice(0, MAX_LISTING_IMAGES)
        );
      }
    } catch {
      setErrorMsg("Erro de rede ao enviar imagem.");
    } finally {
      setIsUploading(false);
    }
  }

  function handleMoveImage(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= imageUrls.length) return;
    setImageUrls((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIndex, 0, moved);
      return copy;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting || isUploading) return;
    setErrorMsg(null);

    const ownProductsPayload: Array<{
      productId: string;
      productVariantId?: string | null;
      quantity: number;
      salePrice?: string | number | null;
      stockQuantity?: string | number | null;
    }> = [];

    const dropshippingProductsPayload: Array<{
      productId: string;
      supplierVariantId?: string | null;
      quantity: number;
      salePrice?: string | number | null;
      stockQuantity?: string | number | null;
    }> = [];

    if (!isKit) {
      if (!singleProduct) {
        setErrorMsg(
          "Selecione pelo menos 1 produto próprio ou de dropshipping para criar o anúncio."
        );
        return;
      }
      if (singleProduct.variants.length > 0) {
        const selectedVars = variationOffers.filter((v) => v.selected);
        if (selectedVars.length === 0) {
          setErrorMsg("Selecione pelo menos 1 variação do produto.");
          return;
        }
        for (const sv of selectedVars) {
          if (!sv.salePrice.trim()) {
            setErrorMsg(
              `Informe o preço de venda para a variação "${sv.label}".`
            );
            return;
          }
        }

        for (const sv of selectedVars) {
          if (singleProduct.sourceType === "OWN") {
            ownProductsPayload.push({
              productId: singleProduct.id,
              productVariantId: sv.variantId,
              quantity: 1,
              salePrice: sv.salePrice.trim().replace(",", "."),
              stockQuantity: sv.stockQuantity.trim() || "0",
            });
          } else {
            dropshippingProductsPayload.push({
              productId: singleProduct.id,
              supplierVariantId: sv.variantId,
              quantity: 1,
              salePrice: sv.salePrice.trim().replace(",", "."),
              stockQuantity: sv.stockQuantity.trim() || "0",
            });
          }
        }
      } else {
        if (singleProduct.sourceType === "OWN") {
          ownProductsPayload.push({
            productId: singleProduct.id,
            productVariantId: null,
            quantity: 1,
          });
        } else {
          dropshippingProductsPayload.push({
            productId: singleProduct.id,
            supplierVariantId: null,
            quantity: 1,
          });
        }
      }
    } else {
      if (kitItems.length === 0) {
        setErrorMsg("Adicione pelo menos 1 item ao Kit.");
        return;
      }
      for (const ki of kitItems) {
        if (ki.product.sourceType === "OWN") {
          ownProductsPayload.push({
            productId: ki.product.id,
            productVariantId: ki.variantId,
            quantity: ki.quantity,
          });
        } else {
          dropshippingProductsPayload.push({
            productId: ki.product.id,
            supplierVariantId: ki.variantId,
            quantity: ki.quantity,
          });
        }
      }
    }

    setIsSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        imageUrls,
        isKit,
        salePrice: hasSingleProductWithVariants
          ? 0
          : salePrice.trim().replace(",", "."),
        stockQuantity: hasSingleProductWithVariants
          ? 0
          : Number(stockQuantity || 0),
        ownProducts: ownProductsPayload,
        dropshippingProducts: dropshippingProductsPayload,
        brand: brand.trim() || null,
        ncm: ncm.trim() || null,
        weightKg: weightKg.trim() || null,
        heightCm: heightCm.trim() || null,
        widthCm: widthCm.trim() || null,
        lengthCm: lengthCm.trim() || null,
        syncSingleProductAttributes:
          isSingleProductInheritance && singleProduct?.sourceType === "OWN"
            ? syncSingleProductAttributes
            : false,
      };

      const res = await fetch(
        isEdit
          ? `/api/management/listings/${listing!.id}`
          : "/api/management/listings",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(
          data?.error?.message ?? "Não foi possível salvar o anúncio."
        );
        return;
      }

      onSaved(data.listing as PublicCatalogListingDto, isEdit);
    } catch {
      setErrorMsg("Falha de conexão ao salvar o anúncio.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const parsedSale = Number(salePrice.replace(",", "."));
  const estimatedMargin =
    !hasSingleProductWithVariants &&
    Number.isFinite(parsedSale) &&
    parsedSale > 0
      ? Math.round((parsedSale - totalCost) * 100) / 100
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="listing-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
              Etapa 2 · Montagem do Anúncio (pré-integração)
            </p>
            <h2
              id="listing-modal-title"
              className="mt-1 text-lg font-semibold text-slate-900"
            >
              {isEdit ? "Editar Anúncio" : "Novo Anúncio"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting || isUploading}
            className="rounded-lg px-2.5 py-1 text-sm text-slate-500 hover:bg-slate-100"
          >
            Fechar
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-5">
          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {errorMsg}
            </div>
          )}

          {/* 1. Origem dos Produtos do Anúncio */}
          <div className="rounded-xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  1. Origem dos Produtos do Anúncio
                </h3>
                <p className="text-xs text-slate-500">
                  Selecione 1 produto próprio ou de Dropshipping (com suas
                  variações) ou adicione múltiplas vezes para montar um Kit.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setSourceTab("OWN");
                      setProductFilter("");
                    }}
                    className={`rounded-lg px-3 py-1.5 transition ${
                      sourceTab === "OWN"
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Produtos Próprios ({ownSelectable.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSourceTab("DROPSHIPPING");
                      setProductFilter("");
                    }}
                    className={`rounded-lg px-3 py-1.5 transition ${
                      sourceTab === "DROPSHIPPING"
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Dropshipping ({dropSelectable.length})
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-3 space-y-3">
              <input
                type="search"
                value={productFilter}
                onChange={(e) => setProductFilter(e.target.value)}
                placeholder={
                  sourceTab === "OWN"
                    ? "Filtrar produtos próprios por SKU, título ou variação..."
                    : "Filtrar produtos de Dropshipping por SKU, título, variação ou fabricante..."
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />

              {activeSourceList.length === 0 ? (
                sourceTab === "OWN" ? (
                  <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                    Você ainda não cadastrou produtos próprios. Cadastre primeiro
                    em <strong>Gerenciamento &gt; Produtos</strong>.
                  </p>
                ) : (
                  <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                    Nenhum produto disponível no catálogo de Dropshipping no
                    momento. Explore em{" "}
                    <Link
                      href="/dropshipping"
                      className="font-semibold text-amber-700 underline"
                    >
                      Dropshipping
                    </Link>
                    .
                  </p>
                )
              ) : filteredProducts.length === 0 ? (
                <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                  Nenhum item encontrado com esse filtro.
                </p>
              ) : (
                <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                  {filteredProducts.slice(0, 25).map((prod) => (
                    <div
                      key={prod.sourceKey}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0 pr-3">
                        <span
                          className={`font-mono font-semibold ${
                            prod.sourceType === "DROPSHIPPING"
                              ? "text-amber-700"
                              : "text-emerald-700"
                          }`}
                        >
                          {prod.sku}
                        </span>{" "}
                        <span className="font-medium text-slate-900">
                          {prod.title}
                        </span>
                        <span className="ml-2 text-slate-500">
                          ({formatBrl(prod.costPrice + prod.extraCost)})
                        </span>
                        {prod.sourceType === "DROPSHIPPING" &&
                          prod.isSavedInMyListings && (
                            <span className="ml-2 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                              Meus Favoritos
                            </span>
                          )}
                        {prod.variants.length > 0 && (
                          <span className="ml-2 rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                            {prod.variants.length} variação(ões)
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleAddProduct(prod)}
                        className="shrink-0 rounded-lg bg-slate-900 px-2.5 py-1 font-semibold text-white hover:bg-slate-800"
                      >
                        {isKit || singleProduct
                          ? "+ Adicionar ao Kit"
                          : "Selecionar"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Visualização dos itens vinculados: Modo Unitário vs Modo Kit */}
            {!isKit && singleProduct && (
              <div className="mt-4 border-t border-slate-100 pt-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-xs">
                  <div>
                    <span className="mr-1.5 rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-700 border border-slate-200">
                      {singleProduct.sourceType === "DROPSHIPPING"
                        ? "Dropshipping"
                        : "Próprio"}
                    </span>
                    <span className="font-mono font-semibold text-emerald-800">
                      {singleProduct.sku}
                    </span>{" "}
                    <strong className="text-slate-900">
                      {singleProduct.title}
                    </strong>
                    <span className="ml-2 text-slate-600">
                      · Custo base: {formatBrl(totalCost)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSingleProduct(null);
                      setVariationOffers([]);
                    }}
                    className="rounded-lg border border-red-200 bg-white px-2 py-1 font-medium text-red-700 hover:bg-red-50"
                  >
                    Remover
                  </button>
                </div>

                {variationOffers.length > 0 && (
                  <div className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-3">
                        <p className="text-xs font-semibold text-slate-800">
                          Variações incluídas neste anúncio
                        </p>
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                          <input
                            type="checkbox"
                            checked={allVariationsSelected}
                            onChange={(e) =>
                              handleToggleAllVariations(e.target.checked)
                            }
                          />
                          <span>
                            {allVariationsSelected
                              ? "Desmarcar todas"
                              : "Selecionar todas"}
                          </span>
                        </label>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={bulkPrice}
                          onChange={(e) => setBulkPrice(e.target.value)}
                          placeholder="Preço R$"
                          className="w-24 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                        />
                        <input
                          type="number"
                          min="0"
                          value={bulkStock}
                          onChange={(e) => setBulkStock(e.target.value)}
                          placeholder="Estoque"
                          className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={handleApplyBulkToVariations}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          Aplicar em todas
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {variationOffers.map((vo) => (
                        <div
                          key={vo.variantId}
                          className="grid grid-cols-1 items-center gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs sm:grid-cols-12"
                        >
                          <label className="flex cursor-pointer items-center gap-2 sm:col-span-5">
                            <input
                              type="checkbox"
                              checked={vo.selected}
                              onChange={(e) =>
                                setVariationOffers((prev) =>
                                  prev.map((item) =>
                                    item.variantId === vo.variantId
                                      ? { ...item, selected: e.target.checked }
                                      : item
                                  )
                                )
                              }
                            />
                            <span className="min-w-0">
                              <strong className="text-slate-900">
                                {vo.label}
                              </strong>
                              <span className="block font-mono text-[11px] text-slate-500">
                                {vo.variantSku} · Custo{" "}
                                {formatBrl(vo.effectiveCost)}
                                {vo.stockDisplay !== undefined && (
                                  <span
                                    className={`ml-1.5 font-sans font-semibold ${
                                      vo.inStock
                                        ? "text-emerald-700"
                                        : "text-rose-700"
                                    }`}
                                  >
                                    · Estoque fab.: {vo.stockDisplay}
                                  </span>
                                )}
                              </span>
                            </span>
                          </label>
                          <div className="sm:col-span-4">
                            <label className="block text-[11px] text-slate-500">
                              Preço de venda (R$) *
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              disabled={!vo.selected}
                              value={vo.salePrice}
                              onChange={(e) =>
                                setVariationOffers((prev) =>
                                  prev.map((item) =>
                                    item.variantId === vo.variantId
                                      ? { ...item, salePrice: e.target.value }
                                      : item
                                  )
                                )
                              }
                              className="mt-0.5 w-full rounded-lg border border-slate-300 px-2 py-1 text-xs disabled:bg-slate-100"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className="block text-[11px] text-slate-500">
                              Estoque *
                            </label>
                            <input
                              type="number"
                              min="0"
                              disabled={!vo.selected}
                              value={vo.stockQuantity}
                              onChange={(e) =>
                                setVariationOffers((prev) =>
                                  prev.map((item) =>
                                    item.variantId === vo.variantId
                                      ? {
                                          ...item,
                                          stockQuantity: e.target.value,
                                        }
                                      : item
                                  )
                                )
                              }
                              className="mt-0.5 w-full rounded-lg border border-slate-300 px-2 py-1 text-xs disabled:bg-slate-100"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {isKit && (
              <div className="mt-4 border-t border-slate-100 pt-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Itens do Kit ({kitItems.length}) · Custo somado:{" "}
                    <span className="text-slate-900">
                      {formatBrl(totalCost)}
                    </span>
                  </p>
                  {kitItems.length <= 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsKit(false);
                        if (kitItems[0]) {
                          setSingleProduct(kitItems[0].product);
                          setVariationOffers(
                            buildOffersForProduct(kitItems[0].product)
                          );
                          applyInheritanceFromSingle(kitItems[0].product);
                        }
                        setKitItems([]);
                      }}
                      className="text-xs font-semibold text-emerald-700 hover:underline"
                    >
                      Voltar para anúncio unitário
                    </button>
                  )}
                </div>

                {kitItems.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">
                    Clique em &ldquo;+ Adicionar ao Kit&rdquo; na lista acima
                    para compor seu kit (você pode misturar produtos próprios e
                    de Dropshipping ou repetir variações).
                  </p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {kitItems.map((ki) => (
                      <div
                        key={ki.localKey}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="mr-1.5 rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-700 border border-slate-200">
                            {ki.product.sourceType === "DROPSHIPPING"
                              ? "Drop"
                              : "Próprio"}
                          </span>
                          <span className="font-mono font-semibold text-emerald-800">
                            {ki.product.sku}
                          </span>{" "}
                          <span className="font-medium text-slate-900">
                            {ki.product.title}
                          </span>
                        </div>

                        {ki.product.variants.length > 0 && (
                          <select
                            value={ki.variantId ?? ""}
                            onChange={(e) =>
                              setKitItems((prev) =>
                                prev.map((item) =>
                                  item.localKey === ki.localKey
                                    ? {
                                        ...item,
                                        variantId: e.target.value || null,
                                      }
                                    : item
                                )
                              )
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                          >
                            {ki.product.variants.map((v) => (
                              <option key={v.variantId} value={v.variantId}>
                                {v.label} ({v.variantSku})
                              </option>
                            ))}
                          </select>
                        )}

                        <div className="flex items-center gap-2">
                          <label className="text-slate-600">Qtd:</label>
                          <input
                            type="number"
                            min={1}
                            max={999}
                            value={ki.quantity}
                            onChange={(e) =>
                              setKitItems((prev) =>
                                prev.map((item) =>
                                  item.localKey === ki.localKey
                                    ? {
                                        ...item,
                                        quantity: Math.max(
                                          1,
                                          Math.min(
                                            999,
                                            Number(e.target.value || 1)
                                          )
                                        ),
                                      }
                                    : item
                                )
                              )
                            }
                            className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveKitItem(ki.localKey)}
                            className="rounded-lg border border-red-200 bg-white px-2 py-1 font-medium text-red-700 hover:bg-red-50"
                          >
                            Remover
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 2. Dados comerciais */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700">
                Título do Anúncio *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Kit 3 Camisetas (Preta + Branca + Azul)"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            {!hasSingleProductWithVariants && (
              <>
                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    Preço de Venda (R$) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={salePrice}
                    onChange={(e) => setSalePrice(e.target.value)}
                    placeholder="0.00"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                  />
                  {estimatedMargin !== null && (
                    <p
                      className={`mt-1 text-xs ${
                        estimatedMargin >= 0
                          ? "text-emerald-700"
                          : "text-red-700"
                      }`}
                    >
                      Margem bruta estimada (antes de taxas):{" "}
                      <strong>{formatBrl(estimatedMargin)}</strong>
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    Estoque *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={stockQuantity}
                    onChange={(e) => setStockQuantity(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </>
            )}
          </div>

          {/* 3. Galeria de até 8 imagens (4b) + Descrição */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Galeria de Imagens do Anúncio ({imageUrls.length} /{" "}
                  {MAX_LISTING_IMAGES})
                </label>
                <p className="text-xs text-slate-500">
                  Adicione até {MAX_LISTING_IMAGES} imagens próprias deste
                  anúncio (a primeira será a capa).
                </p>
              </div>
              <label
                className={`inline-flex shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 ${
                  imageUrls.length >= MAX_LISTING_IMAGES
                    ? "pointer-events-none opacity-50"
                    : ""
                }`}
              >
                {isUploading ? "Enviando..." : "+ Enviar arquivo(s)"}
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  disabled={
                    isUploading ||
                    isSubmitting ||
                    imageUrls.length >= MAX_LISTING_IMAGES
                  }
                  onChange={(e) => {
                    void handleFilesUpload(e.target.files);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>

            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={pendingImageUrl}
                onChange={(e) => setPendingImageUrl(e.target.value)}
                placeholder="https://... (cole a URL da imagem)"
                disabled={imageUrls.length >= MAX_LISTING_IMAGES}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddImageUrl}
                disabled={
                  !pendingImageUrl.trim() ||
                  imageUrls.length >= MAX_LISTING_IMAGES
                }
                className="shrink-0 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                + Adicionar URL
              </button>
            </div>

            {imageUrls.length > 0 && (
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {imageUrls.map((url, idx) => (
                  <div
                    key={`${url}-${idx}`}
                    className="rounded-xl border border-slate-200 bg-white p-2"
                  >
                    <div className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={url}
                        alt={`Imagem ${idx + 1} do anúncio`}
                        referrerPolicy="no-referrer"
                        className="h-24 w-full rounded-lg object-cover"
                      />
                      {idx === 0 && (
                        <span className="absolute left-1.5 top-1.5 rounded-md bg-emerald-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                          Capa
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-1 text-[11px]">
                      <div className="flex gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveImage(idx, -1)}
                          className="rounded border border-slate-200 px-1.5 py-0.5 disabled:opacity-40"
                          title="Mover para esquerda"
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          disabled={idx === imageUrls.length - 1}
                          onClick={() => handleMoveImage(idx, 1)}
                          className="rounded border border-slate-200 px-1.5 py-0.5 disabled:opacity-40"
                          title="Mover para direita"
                        >
                          →
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setImageUrls((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="font-medium text-red-700 hover:underline"
                      >
                        Remover
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-3">
              <label className="block text-xs font-medium text-slate-600">
                Descrição do Anúncio
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Descrição detalhada do anúncio que será usada na publicação nos marketplaces..."
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>

          {/* 4. Características técnicas e Embalagem (5a) */}
          <div className="rounded-xl border border-slate-200 p-4">
            <div
              className={`mb-3 rounded-xl border px-3.5 py-2.5 text-xs ${
                !isSingleProductInheritance
                  ? "border-sky-200 bg-sky-50 text-sky-900"
                  : "border-emerald-200 bg-emerald-50 text-emerald-900"
              }`}
            >
              {isSingleProductInheritance ? (
                <span>
                  <strong>Anúncio de produto único:</strong> características
                  herdadas automaticamente de{" "}
                  <strong>{singleProduct.sku}</strong>. Se faltar algum dado ou
                  quiser ajustar, você pode editar aqui.
                </span>
              ) : (
                <span>
                  <strong>Modo Kit / Múltiplos itens:</strong> preencha abaixo
                  as características consolidadas (marca, NCM, peso e dimensões
                  da embalagem) deste anúncio.
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Marca
                </label>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  NCM
                </label>
                <input
                  type="text"
                  value={ncm}
                  onChange={(e) => setNcm(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Peso (kg)
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Altura Embalagem (cm)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Largura Embalagem (cm)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={widthCm}
                  onChange={(e) => setWidthCm(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Comprimento Embalagem (cm)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={lengthCm}
                  onChange={(e) => setLengthCm(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {isSingleProductInheritance &&
              singleProduct &&
              singleProduct.sourceType === "OWN" && (
                <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={syncSingleProductAttributes}
                    onChange={(e) =>
                      setSyncSingleProductAttributes(e.target.checked)
                    }
                  />
                  <span>
                    Aplicar alterações dessas características também no Produto
                    vinculado ({singleProduct.sku})
                  </span>
                </label>
              )}
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting || isUploading}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isUploading}
              className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {isSubmitting
                ? "Salvando..."
                : isEdit
                ? "Salvar anúncio"
                : "Criar anúncio"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
