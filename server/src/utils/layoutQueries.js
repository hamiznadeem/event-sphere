export function literalSearch(search = "") {
  return search.trim() ? new RegExp(RegExp.escape(search.trim()), "i") : null;
}

export async function listLayoutRecords(
  model,
  filter,
  query,
  totalKey,
  populate = () => {},
  sort,
) {
  const currentPage = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 10);
  const direction = query.sort === "oldest" ? 1 : -1;
  const list = model
    .find(filter)
    .sort(sort ?? { createdAt: direction, _id: direction })
    .skip((currentPage - 1) * limit)
    .limit(limit);
  populate(list);
  const [records, total] = await Promise.all([
    list,
    model.countDocuments(filter),
  ]);
  return {
    records,
    pagination: {
      currentPage,
      totalPages: Math.ceil(total / limit),
      [totalKey]: total,
      limit,
    },
  };
}

export function expoSummary(expo) {
  const { id, title, city, venue, status, startDate, endDate } = expo;
  return { id, title, city, venue, status, startDate, endDate };
}

export function floorSummary(floor) {
  const { id, name, hallName, floorNumber, width, height, isPublished } = floor;
  return { id, name, hallName, floorNumber, width, height, isPublished };
}

export const basicExpoFields = "title city venue status startDate endDate";
export const basicFloorFields =
  "name hallName floorNumber width height isPublished";
