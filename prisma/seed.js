const bcrypt = require("bcryptjs");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

function slugify(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^\w-]/g, "");
}

async function main() {
  console.log("🌱 Starting database seeding...");

  // Create Super Admin
  const superAdminEmail = "beltiquee1@gmail.com";
  const superAdminPassword = "admin123456";

  const existingSuperAdmin = await prisma.user.findUnique({
    where: { email: superAdminEmail },
  });

  if (existingSuperAdmin) {
    console.log("⚠️  Super Admin already exists");
  } else {
    const hashedPassword = await bcrypt.hash(superAdminPassword, 10);

    const superAdmin = await prisma.user.create({
      data: {
        email: superAdminEmail,
        password: hashedPassword,
        firstName: "Super",
        lastName: "Admin",
        phone: "+233000000000",
        role: "ADMIN", // ✔ matches schema
      },
    });

    // Create cart for super admin
    await prisma.cart.create({
      data: {
        userId: superAdmin.id,
      },
    });

    console.log("✅ Super Admin created successfully");
    console.log("📧 Email:", superAdminEmail);
    console.log("🔑 Password:", superAdminPassword);
    console.log("⚠️  PLEASE CHANGE THIS PASSWORD AFTER FIRST LOGIN!");
  }

  // Create Beltiquee fashion categories
  const categories = [
    { name: "Bespoke Couture", description: "Handcrafted made-to-measure couture and bridal garments" },
    { name: "Ready-to-Wear", description: "Contemporary everyday luxury and chic dresses" },
    { name: "Evening Gowns", description: "Opulent dinner wear, gala corsets, and evening designs" },
    { name: "Modest Luxury", description: "Graceful silhouettes, flowing gowns, and statement sets" },
  ];

  for (const category of categories) {
    const existingCategory = await prisma.category.findUnique({
      where: { name: category.name },
    });

    if (!existingCategory) {
      await prisma.category.create({
        data: {
          name: category.name,
          description: category.description,
          slug: slugify(category.name), // ✔ required field
        },
      });

      console.log(`✅ Category created: ${category.name}`);
    }
  }

  console.log("🎉 Database seeding completed!");
}

main()
  .catch((e) => {
    console.error("❌ Error during seeding:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
