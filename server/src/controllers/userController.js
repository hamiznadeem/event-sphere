import {
  applicationTransaction,
  rejectWrite,
} from "../services/applicationWrites.js";
import { publicRoles, roles } from "../constants/roles.js";
import { profileImages } from "../middleware/uploadMiddleware.js";
import User from "../models/User.js";
import {
  cleanUpFailedImageWrite,
  removeImage,
  saveImage,
} from "../utils/imageFiles.js";

const authenticationRequired = {
  success: false,
  message: "Authentication required",
};
const userNotFound = { success: false, message: "User not found" };

function ownProfile(user) {
  return { _id: user.id, isActive: true, tokenVersion: user.tokenVersion };
}

export function getProfile(req, res) {
  return res.json({
    success: true,
    message: "Profile retrieved successfully",
    data: { user: req.user.toProfile() },
  });
}

export async function updateProfile(req, res) {
  const { name, phone } = req.body ?? {};
  const changes = {};
  if (name !== undefined) changes.name = name;
  if (phone !== undefined) changes.phone = phone;

  if (!Object.keys(changes).length) {
    return res.status(400).json({
      success: false,
      message: "Provide a name or phone number to update",
    });
  }

  const user = await User.findOneAndUpdate(
    ownProfile(req.user),
    { $set: changes },
    {
      returnDocument: "after",
      runValidators: true,
    },
  );
  if (!user) return res.status(401).json(authenticationRequired);

  return res.json({
    success: true,
    message: "Profile updated successfully",
    data: { user: user.toProfile() },
  });
}

export async function setProfileImage(req, res) {
  const profileImage = await saveImage(profileImages, req.file);
  let previous;
  const updatedAt = new Date();
  try {
    // The previous image comes from this exact write, even when uploads race.
    previous = await User.findOneAndUpdate(
      ownProfile(req.user),
      { $set: { profileImage, updatedAt } },
      { returnDocument: "before", timestamps: false },
    );
  } catch (error) {
    await cleanUpFailedImageWrite(profileImages, profileImage, error);
    throw error;
  }

  if (!previous) {
    await removeImage(profileImages, profileImage);
    return res.status(401).json(authenticationRequired);
  }

  await removeImage(profileImages, previous.profileImage);
  return res.json({
    success: true,
    message: "Profile picture updated successfully",
    data: {
      profileImage,
      user: { ...previous.toProfile(), profileImage, updatedAt },
    },
  });
}

export async function removeProfileImage(req, res) {
  const previous = await User.findOneAndUpdate(
    ownProfile(req.user),
    { $set: { profileImage: null } },
    { returnDocument: "before" },
  );
  if (!previous) return res.status(401).json(authenticationRequired);

  await removeImage(profileImages, previous.profileImage);
  return res.json({
    success: true,
    message: "Profile picture removed successfully",
    data: { profileImage: null },
  });
}

export async function listUsers(req, res) {
  const {
    page = "1",
    limit = "10",
    search = "",
    role,
    isActive,
    sort = "newest",
  } = req.query;
  const currentPage = Number(page);
  const pageSize = Number(limit);
  const direction = sort === "oldest" ? 1 : -1;
  const filter = {};
  if (role) filter.role = role;
  if (isActive !== undefined) filter.isActive = isActive === "true";
  if (search.trim()) {
    const match = new RegExp(RegExp.escape(search.trim()), "i");
    filter.$or = [{ name: match }, { email: match }];
  }

  const [users, totalUsers] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: direction, _id: direction })
      .skip((currentPage - 1) * pageSize)
      .limit(pageSize),
    User.countDocuments(filter),
  ]);

  return res.json({
    success: true,
    message: "Users retrieved successfully",
    data: {
      users: users.map((user) => user.toProfile()),
      pagination: {
        currentPage,
        totalPages: Math.ceil(totalUsers / pageSize),
        totalUsers,
        limit: pageSize,
      },
    },
  });
}

export async function getUser(req, res) {
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json(userNotFound);

  return res.json({
    success: true,
    message: "User retrieved successfully",
    data: { user: user.toProfile() },
  });
}

function statusUpdate(isActive) {
  const update = { $set: { isActive } };
  if (!isActive) {
    update.$inc = { tokenVersion: 1 };
    update.$unset = { passwordResetToken: "", passwordResetExpires: "" };
  }

  return update;
}

export async function updateUserStatus(req, res) {
  const { isActive } = req.body;
  const user = await User.findOneAndUpdate(
    { _id: req.params.id, role: { $in: publicRoles } },
    statusUpdate(isActive),
    { returnDocument: "after" },
  );

  if (!user) {
    if (await User.exists({ _id: req.params.id })) {
      return res.status(403).json({
        success: false,
        message: "Admin account status cannot be changed here",
      });
    }
    return res.status(404).json(userNotFound);
  }

  if (!isActive) req.app.locals.chat?.disconnectUser(user.id);
  return res.json({
    success: true,
    message: "Account status updated successfully",
    data: { user: user.toProfile() },
  });
}

export async function createAdmin(req, res) {
  const { name, email, password, phone } = req.body;
  try {
    const user = await User.create({
      name,
      email,
      password,
      phone,
      role: roles.ADMIN,
    });
    return res
      .status(201)
      .json({
        success: true,
        message: "Admin created",
        data: { user: user.toProfile() },
      });
  } catch (error) {
    if (error.code === 11000)
      rejectWrite(409, "An account already uses this email.");
    throw error;
  }
}

export async function editAdmin(req, res) {
  if (req.user.id === req.params.id.toLowerCase())
    rejectWrite(403, "Edit your own profile in Account settings.");
  const { name, phone } = req.body ?? {};
  const changes = {};
  if (name !== undefined) changes.name = name;
  if (phone !== undefined) changes.phone = phone || null;
  if (!Object.keys(changes).length)
    rejectWrite(400, "Provide a name or phone number.");
  const user = await User.findOneAndUpdate(
    { _id: req.params.id, role: roles.ADMIN },
    { $set: changes },
    { returnDocument: "after", runValidators: true },
  );
  if (!user) return res.status(404).json(userNotFound);
  return res.json({
    success: true,
    message: "Admin updated",
    data: { user: user.toProfile() },
  });
}

export async function updateAdminStatus(req, res) {
  const { isActive } = req.body;
  if (req.user.id === req.params.id.toLowerCase())
    rejectWrite(403, "You cannot change your own account status.");
  const user = await applicationTransaction(async (session) => {
    // Lock the distinct active caller so simultaneous deactivations cannot leave zero admins.
    const actor = await User.updateOne(
      { ...ownProfile(req.user), role: roles.ADMIN },
      { $inc: { __v: 1 } },
      { session, timestamps: false },
    );
    if (!actor.matchedCount)
      rejectWrite(401, "Sign in again to manage admins.");
    const target = await User.findOneAndUpdate(
      { _id: req.params.id, role: roles.ADMIN, isActive: !isActive },
      statusUpdate(isActive),
      { session, returnDocument: "after" },
    );
    if (!target) {
      if (
        await User.exists({ _id: req.params.id, role: roles.ADMIN }).session(
          session,
        )
      )
        rejectWrite(
          409,
          "This account status has already changed. Refresh the list.",
        );
      rejectWrite(404, "Admin not found.");
    }
    return target;
  });
  if (!isActive) req.app.locals.chat?.disconnectUser(user.id);
  return res.json({
    success: true,
    message: "Admin status updated",
    data: { user: user.toProfile() },
  });
}
