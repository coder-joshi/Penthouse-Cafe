import "dotenv/config";
import mongoose from "mongoose";
import dns from "node:dns";
import User from "./src/modules/auth/auth.model.js";

// Force Google DNS to fix querySrv ECONNREFUSED error on Windows/certain networks
dns.setServers(["8.8.8.8", "8.8.4.4"]);

async function createAdmin() {
  try {
    const adminEmail = process.env.SEED_ADMIN_EMAIL || "admin@penthouse.com";
    const adminPassword = process.env.SEED_ADMIN_PASSWORD;

    if (!adminPassword || adminPassword.length < 8) {
      console.error("Set SEED_ADMIN_PASSWORD (min 8 chars) in backend/.env before running seedAdmin.js");
      process.exit(1);
    }

    await mongoose.connect(process.env.MONGO_URI);
    
    // Check if admin exists
    const existing = await User.findOne({ email: adminEmail });
    if (existing) {
      console.log("Admin already exists. Deleting to reset...");
      await User.deleteOne({ email: adminEmail });
    }

    const admin = new User({
      name: "Admin",
      email: adminEmail,
      password: adminPassword, // Mongoose pre-save hook will hash this
      role: "admin",
      isVerified: true
    });
    await admin.save();
    console.log(`SUCCESS: Admin created for ${adminEmail}`);
    process.exit(0);
  } catch (error) {
    console.error("Error creating admin:", error);
    process.exit(1);
  }
}

createAdmin();
