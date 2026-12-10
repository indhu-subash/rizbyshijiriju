import { Request, Response } from 'express';
import prisma from '../config/db';
import { syncBestsellers } from '../services/bestsellerService';

export async function getProducts(req: Request, res: Response): Promise<void> {
  try {
    const { category, collection, query, priceRange, sort, color, colors } = req.query;

    // Run bestseller sync in background if needed
    syncBestsellers().catch(() => {});

    const whereClause: any = { isActive: true, stock: { gt: 0 } };

    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    if (category) {
      const catStr = String(category).trim();
      const catNorm = catStr.toLowerCase();
      const unhyphenated = catStr.replace(/-/g, ' ').trim();
      const unhyphenatedNorm = unhyphenated.toLowerCase();

      const singularCat = catNorm.endsWith('s') ? catNorm.slice(0, -1) : catNorm;
      const pluralCat = catNorm.endsWith('s') ? catNorm : catNorm + 's';
      const singularUnhyphenated = unhyphenatedNorm.endsWith('s') ? unhyphenatedNorm.slice(0, -1) : unhyphenatedNorm;
      const pluralUnhyphenated = unhyphenatedNorm.endsWith('s') ? unhyphenatedNorm : unhyphenatedNorm + 's';

      const catConditions: any[] = [
        { category: { equals: catStr, mode: 'insensitive' } },
        { category: { equals: catNorm, mode: 'insensitive' } },
        { category: { equals: unhyphenated, mode: 'insensitive' } },
        { category: { equals: unhyphenatedNorm, mode: 'insensitive' } },
        { category: { equals: singularCat, mode: 'insensitive' } },
        { category: { equals: pluralCat, mode: 'insensitive' } },
        { category: { equals: singularUnhyphenated, mode: 'insensitive' } },
        { category: { equals: pluralUnhyphenated, mode: 'insensitive' } },
      ];

      if (["men's jewellery", "men's", 'mens', 'mens jewellery', 'mens-jewellery'].includes(catNorm)) {
        catConditions.push(
          { category: { equals: "Men's", mode: 'insensitive' } },
          { category: { equals: "Men's Jewellery", mode: 'insensitive' } },
          { collection: { equals: "Men's Jewellery", mode: 'insensitive' } },
          { collection: { equals: "Men's", mode: 'insensitive' } },
          { gender: { equals: 'Men', mode: 'insensitive' } }
        );
      } else if (['kids jewellery', 'kids', 'kids-jewellery'].includes(catNorm)) {
        catConditions.push(
          { category: { equals: 'Kids Jewellery', mode: 'insensitive' } },
          { category: { equals: 'Kids', mode: 'insensitive' } },
          { category: { equals: 'kids earrings', mode: 'insensitive' } },
          { collection: { equals: 'Kids', mode: 'insensitive' } },
          { gender: { equals: 'Kids', mode: 'insensitive' } },
          { ageGroup: { equals: 'Kids', mode: 'insensitive' } }
        );
      } else if (['jewellery sets', 'jewellery set', 'jewellery-sets'].includes(catNorm)) {
        catConditions.push(
          { category: { equals: 'Choker set', mode: 'insensitive' } },
          { category: { equals: 'Long-Short Haram', mode: 'insensitive' } },
          { category: { equals: 'Combo', mode: 'insensitive' } },
          { category: { equals: 'Haaram', mode: 'insensitive' } }
        );
      }

      whereClause.OR = catConditions;
    }

    if (collection) {
      const colStr = String(collection).trim();
      const lowerCol = colStr.toLowerCase();

      if (lowerCol.includes('new arrival') || lowerCol.includes('new-arrival') || lowerCol === 'new arrivals') {
        whereClause.OR = [
          { createdAt: { gte: thirtyDaysAgo } },
          { newArrival: true },
        ];
      } else if (
        lowerCol.includes('best seller') ||
        lowerCol.includes('bestseller') ||
        lowerCol === 'best-sellers' ||
        lowerCol === 'best sellers'
      ) {
        const bestsellerConditions = [
          { bestseller: true },
          { collection: { equals: 'Best Sellers', mode: 'insensitive' } },
          { tags: { has: 'bestseller' } },
        ];
        if (whereClause.OR) {
          whereClause.AND = [{ OR: whereClause.OR }, { OR: bestsellerConditions }];
          delete whereClause.OR;
        } else {
          whereClause.OR = bestsellerConditions;
        }
      } else {
        const slugified = lowerCol.replace(/['’]/g, '').replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-');
        const unhyphenated = colStr.replace(/-/g, ' ').trim();

        const isMensQuery = ['mens', "men's", 'men', 'for him', "men's jewellery", 'mens jewellery', 'mens-jewellery'].includes(lowerCol) || slugified === 'mens' || slugified === 'mens-jewellery';
        const isKidsQuery = ['kids', 'kids jewellery', 'kids-jewellery', 'little treasures'].includes(lowerCol) || slugified === 'kids' || slugified === 'kids-jewellery';
        const isHairQuery = ['hair accessories', 'hair-accessories'].includes(lowerCol) || slugified === 'hair-accessories';

        const targetCollection = await prisma.collection.findFirst({
          where: {
            OR: [
              { id: colStr },
              { slug: slugified },
              { name: { equals: colStr, mode: 'insensitive' } },
              { name: { equals: unhyphenated, mode: 'insensitive' } },
              ...(isMensQuery
                ? [
                    { slug: 'mens-jewellery' },
                    { name: { equals: "Men's Jewellery", mode: 'insensitive' as const } },
                    { name: { equals: "Men's", mode: 'insensitive' as const } },
                  ]
                : []),
            ],
          },
        });

        const colConditions: any[] = [];

        if (targetCollection) {
          colConditions.push({ collectionId: targetCollection.id });
          colConditions.push({ collection: { equals: targetCollection.name, mode: 'insensitive' } });
        }

        colConditions.push({ collection: { equals: colStr, mode: 'insensitive' } });
        colConditions.push({ collection: { equals: unhyphenated, mode: 'insensitive' } });
        colConditions.push({ tags: { has: colStr.toLowerCase() } });
        colConditions.push({ tags: { has: unhyphenated.toLowerCase() } });

        if (isMensQuery) {
          colConditions.push({ collection: { equals: "Men's Jewellery", mode: 'insensitive' } });
          colConditions.push({ collection: { equals: "Men's", mode: 'insensitive' } });
          colConditions.push({ category: { equals: "Men's Jewellery", mode: 'insensitive' } });
          colConditions.push({ category: { equals: "Men's", mode: 'insensitive' } });
          colConditions.push({ gender: { equals: 'Men', mode: 'insensitive' } });
          colConditions.push({ tags: { hasSome: ["men's", 'mens', "men's jewellery", 'mens-jewellery', 'men'] } });
        } else if (isKidsQuery) {
          colConditions.push({ gender: { equals: 'Kids', mode: 'insensitive' } });
          colConditions.push({ ageGroup: { equals: 'Kids', mode: 'insensitive' } });
          colConditions.push({ category: { equals: 'Kids Jewellery', mode: 'insensitive' } });
          colConditions.push({ category: { equals: 'Kids', mode: 'insensitive' } });
        } else if (isHairQuery) {
          colConditions.push({ category: { equals: 'Hair Accessories', mode: 'insensitive' } });
        }

        if (whereClause.OR) {
          whereClause.AND = [{ OR: whereClause.OR }, { OR: colConditions }];
          delete whereClause.OR;
        } else {
          whereClause.OR = colConditions;
        }
      }
    }

    // Color filter parameter support (single 'color' or 'colors' array / comma-separated)
    const rawColorParam = color || colors;
    if (rawColorParam) {
      const colorList = (Array.isArray(rawColorParam) ? rawColorParam.map(String) : String(rawColorParam).split(','))
        .map((c) => c.trim())
        .filter(Boolean);

      if (colorList.length > 0) {
        const colorVariants = Array.from(
          new Set(
            colorList.flatMap((c) => [
              c,
              c.toLowerCase(),
              c.toUpperCase(),
              c.charAt(0).toUpperCase() + c.slice(1).toLowerCase(),
            ])
          )
        );
        whereClause.colors = { hasSome: colorVariants };
      }
    }

    // Smart multi-field, multi-token case-insensitive search
    if (query) {
      const rawQuery = String(query).trim();
      const tokens = rawQuery.split(/\s+/).filter(Boolean);

      if (tokens.length > 0) {
        const tokenConditions = tokens.map((token) => {
          const capitalized = token.charAt(0).toUpperCase() + token.slice(1).toLowerCase();
          return {
            OR: [
              { name: { contains: token, mode: 'insensitive' } },
              { description: { contains: token, mode: 'insensitive' } },
              { category: { contains: token, mode: 'insensitive' } },
              { collection: { contains: token, mode: 'insensitive' } },
              { tags: { has: token.toLowerCase() } },
              { colors: { hasSome: [token, token.toLowerCase(), token.toUpperCase(), capitalized] } },
            ],
          };
        });

        if (whereClause.AND && Array.isArray(whereClause.AND)) {
          whereClause.AND.push(...tokenConditions);
        } else if (whereClause.AND) {
          whereClause.AND = [whereClause.AND, ...tokenConditions];
        } else {
          whereClause.AND = tokenConditions;
        }
      }
    }

    if (priceRange) {
      const range = String(priceRange);
      if (range === 'Under ₹500') {
        whereClause.price = { lt: 500 };
      } else if (range === '₹500–₹999') {
        whereClause.price = { gte: 500, lt: 1000 };
      } else if (range === '₹1,000–₹1,999') {
        whereClause.price = { gte: 1000, lt: 2000 };
      } else if (range === '₹2,000+') {
        whereClause.price = { gte: 2000 };
      }
    }

    let orderBy: any = [{ featured: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }];
    const isBestsellerSort = sort && (String(sort).toLowerCase().includes('best') || String(sort).toLowerCase().includes('bestseller'));

    if (sort) {
      const sortVal = String(sort);
      if (sortVal === 'Price Low to High') {
        orderBy = [{ price: 'asc' }, { createdAt: 'desc' }, { id: 'desc' }];
      } else if (sortVal === 'Price High to Low') {
        orderBy = [{ price: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }];
      } else if (sortVal === 'Newest') {
        orderBy = [{ createdAt: 'desc' }, { id: 'desc' }];
      } else if (!isBestsellerSort) {
        orderBy = [{ featured: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }];
      }
    } else if (collection && (String(collection).toLowerCase().includes('new arrival') || String(collection).toLowerCase().includes('new-arrival'))) {
      orderBy = [{ createdAt: 'desc' }, { id: 'desc' }];
    }

    const PRODUCT_SELECT_FIELDS = {
      id: true,
      name: true,
      slug: true,
      description: true,
      price: true,
      originalPrice: true,
      category: true,
      collection: true,
      colors: true,
      gender: true,
      ageGroup: true,
      images: true,
      material: true,
      finish: true,
      rating: true,
      reviews: true,
      stock: true,
      tags: true,
      featured: true,
      bestseller: true,
      newArrival: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    };

    let products: any[] = [];
    try {
      products = await prisma.product.findMany({
        where: whereClause,
        orderBy: isBestsellerSort ? undefined : orderBy,
      });
    } catch (findErr) {
      console.warn('findMany default query failed, falling back to explicit select fields:', findErr);
      products = await prisma.product.findMany({
        where: whereClause,
        orderBy: isBestsellerSort ? undefined : orderBy,
        select: PRODUCT_SELECT_FIELDS,
      });
    }

    // Compute actual units sold from confirmed/paid OrderItems cleanly
    const salesMap = new Map<string, number>();
    try {
      const orderItems = await prisma.orderItem.findMany({
        where: {
          productId: { not: null },
          order: {
            orderStatus: { notIn: ['Cancelled', 'cancelled', 'FAILED', 'failed'] },
            paymentStatus: { in: ['paid', 'Paid', 'PAID', 'SUCCESS', 'success', 'COMPLETED', 'completed'] },
          },
        },
        select: {
          productId: true,
          quantity: true,
        },
      });

      orderItems.forEach((item) => {
        if (item.productId) {
          const current = salesMap.get(item.productId) || 0;
          salesMap.set(item.productId, current + (item.quantity || 1));
        }
      });
    } catch (err) {
      console.warn('Could not compute sales rankings dynamically:', err);
    }

    // Map unitsSold & derive dynamic bestseller & newArrival status
    let mappedProducts = products.map((p) => {
      const unitsSold = salesMap.get(p.id) || 0;
      const isNew = p.createdAt ? (new Date(p.createdAt).getTime() >= thirtyDaysAgo.getTime()) : !!p.newArrival;
      // Product is a bestseller if it has actual confirmed sales or is explicitly flagged as bestseller
      const isBestseller = unitsSold > 0 || !!p.bestseller;

      return {
        ...p,
        unitsSold,
        bestseller: isBestseller,
        newArrival: isNew,
      };
    });

    const isBestsellerCollection = collection && (
      String(collection).toLowerCase().includes('best') ||
      String(collection).toLowerCase().includes('bestseller')
    );

    if (isBestsellerSort || isBestsellerCollection) {
      mappedProducts = mappedProducts.filter((p) => p.bestseller || p.unitsSold > 0);
      mappedProducts.sort((a, b) => {
        if (b.unitsSold !== a.unitsSold) {
          return b.unitsSold - a.unitsSold;
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
    }

    res.status(200).json({ products: mappedProducts });
  } catch (error: any) {
    console.error('Fetch products error:', error);
    res.status(500).json({ error: 'Failed to fetch products.', details: error?.message || String(error) });
  }
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function normalizeSlug(str: string): string {
  let decoded = str;
  try {
    decoded = decodeURIComponent(str);
  } catch (e) {
    decoded = str;
  }
  return decoded
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-');
}

export async function findProductBySlugOrId(identifier: string, mustBeActive = true) {
  if (!identifier || typeof identifier !== 'string') return null;

  let decoded = identifier.trim();
  try {
    decoded = decodeURIComponent(identifier).trim();
  } catch (e) {
    decoded = identifier.trim();
  }

  if (!decoded) return null;

  const normalized = normalizeSlug(decoded);
  const unhyphenated = decoded.replace(/-/g, ' ').trim();
  const activeCondition = mustBeActive ? { isActive: true } : {};
  const includeVariantsAndSizes = {
    variants: true,
    sizes: true,
    categoryRel: true,
  };

  // 1. Try exact ID match (whether UUID or custom string ID)
  let product = await prisma.product.findFirst({
    where: { id: decoded, ...activeCondition },
    include: includeVariantsAndSizes,
  });
  if (product) return product;

  // 2. Try case-insensitive ID match
  product = await prisma.product.findFirst({
    where: { id: { equals: decoded, mode: 'insensitive' }, ...activeCondition },
    include: includeVariantsAndSizes,
  });
  if (product) return product;

  // 3. Try exact slug match
  product = await prisma.product.findFirst({
    where: { slug: decoded, ...activeCondition },
    include: includeVariantsAndSizes,
  });
  if (product) return product;

  // 4. Try case-insensitive slug match
  product = await prisma.product.findFirst({
    where: { slug: { equals: decoded, mode: 'insensitive' }, ...activeCondition },
    include: includeVariantsAndSizes,
  });
  if (product) return product;

  // 5. Try exact case-insensitive name match
  product = await prisma.product.findFirst({
    where: { name: { equals: decoded, mode: 'insensitive' }, ...activeCondition },
    include: includeVariantsAndSizes,
  });
  if (product) return product;

  // 6. Try unhyphenated name match (exact case-insensitive)
  if (unhyphenated) {
    product = await prisma.product.findFirst({
      where: { name: { equals: unhyphenated, mode: 'insensitive' }, ...activeCondition },
      include: includeVariantsAndSizes,
    });
    if (product) return product;
  }

  // 7. Try normalized slug match (exact case-insensitive)
  if (normalized) {
    product = await prisma.product.findFirst({
      where: { slug: { equals: normalized, mode: 'insensitive' }, ...activeCondition },
      include: includeVariantsAndSizes,
    });
    if (product) return product;
  }

  return null;
}

export async function getProductBySlug(req: Request, res: Response): Promise<void> {
  try {
    const { slug } = req.params;
    const product = await findProductBySlugOrId(slug, true);

    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const orderItemCount = await prisma.orderItem.count({
      where: {
        productId: product.id,
        order: {
          orderStatus: { notIn: ['Cancelled', 'cancelled', 'FAILED', 'failed'] },
          paymentStatus: { in: ['paid', 'Paid', 'PAID', 'SUCCESS', 'success', 'COMPLETED', 'completed'] },
        },
      },
    }).catch(() => 0);

    const isBestseller = product.bestseller || orderItemCount > 0;

    res.status(200).json({
      product: {
        ...product,
        bestseller: isBestseller,
        unitsSold: orderItemCount,
      },
    });
  } catch (error) {
    console.error('Fetch product by slug error:', error);
    res.status(500).json({ error: 'Failed to fetch product.' });
  }
}

export async function getProductById(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const product = await findProductBySlugOrId(id, true);

    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const orderItemCount = await prisma.orderItem.count({
      where: {
        productId: product.id,
        order: {
          orderStatus: { notIn: ['Cancelled', 'cancelled', 'FAILED', 'failed'] },
          paymentStatus: { in: ['paid', 'Paid', 'PAID', 'SUCCESS', 'success', 'COMPLETED', 'completed'] },
        },
      },
    }).catch(() => 0);

    const isBestseller = product.bestseller || orderItemCount > 0;

    res.status(200).json({
      product: {
        ...product,
        bestseller: isBestseller,
        unitsSold: orderItemCount,
      },
    });
  } catch (error) {
    console.error('Fetch product by ID error:', error);
    res.status(500).json({ error: 'Failed to fetch product.' });
  }
}
