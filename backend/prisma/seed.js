// prisma/seed.js
// Run: npx prisma db seed

const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // ─── Currencies ───────────────────────────────────────────────
  const currencies = await Promise.all([
    prisma.currency.upsert({
      where: { code: 'INR' },
      update: {},
      create: { code: 'INR', name: 'Indian Rupee', symbol: '₹' },
    }),
    prisma.currency.upsert({
      where: { code: 'USD' },
      update: {},
      create: { code: 'USD', name: 'US Dollar', symbol: '$' },
    }),
    prisma.currency.upsert({
      where: { code: 'EUR' },
      update: {},
      create: { code: 'EUR', name: 'Euro', symbol: '€' },
    }),
    prisma.currency.upsert({
      where: { code: 'GBP' },
      update: {},
      create: { code: 'GBP', name: 'British Pound', symbol: '£' },
    }),
    prisma.currency.upsert({
      where: { code: 'AED' },
      update: {},
      create: { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ' },
    }),
    prisma.currency.upsert({
      where: { code: 'SGD' },
      update: {},
      create: { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$' },
    }),
    prisma.currency.upsert({
      where: { code: 'JPY' },
      update: {},
      create: { code: 'JPY', name: 'Japanese Yen', symbol: '¥' },
    }),
    prisma.currency.upsert({
      where: { code: 'CAD' },
      update: {},
      create: { code: 'CAD', name: 'Canadian Dollar', symbol: 'CA$' },
    }),
    prisma.currency.upsert({
      where: { code: 'AUD' },
      update: {},
      create: { code: 'AUD', name: 'Australian Dollar', symbol: 'A$' },
    }),
  ]);

  const inrCurrency = currencies.find((c) => c.code === 'INR');
  const usdCurrency = currencies.find((c) => c.code === 'USD');

  console.log(`✅ Seeded ${currencies.length} currencies`);

  // ─── Exchange Rates ────────────────────────────────────────────
  await prisma.exchangeRate.upsert({
    where: { fromCurrency_toCurrency: { fromCurrency: 'USD', toCurrency: 'INR' } },
    update: { rate: 83.5 },
    create: { fromCurrency: 'USD', toCurrency: 'INR', rate: 83.5 },
  });
  await prisma.exchangeRate.upsert({
    where: { fromCurrency_toCurrency: { fromCurrency: 'EUR', toCurrency: 'INR' } },
    update: { rate: 90.2 },
    create: { fromCurrency: 'EUR', toCurrency: 'INR', rate: 90.2 },
  });
  await prisma.exchangeRate.upsert({
    where: { fromCurrency_toCurrency: { fromCurrency: 'GBP', toCurrency: 'INR' } },
    update: { rate: 105.8 },
    create: { fromCurrency: 'GBP', toCurrency: 'INR', rate: 105.8 },
  });

  console.log('✅ Seeded exchange rates');

  // ─── Demo Users ────────────────────────────────────────────────
  const passwordHash = await bcrypt.hash('Password@123', 12);

  const suresh = await prisma.user.upsert({
    where: { email: 'suresh@demo.com' },
    update: {},
    create: {
      email: 'suresh@demo.com',
      name: 'Suresh Kumar',
      passwordHash,
      isVerified: true,
      isActive: true,
    },
  });

  const aisha = await prisma.user.upsert({
    where: { email: 'aisha@demo.com' },
    update: {},
    create: {
      email: 'aisha@demo.com',
      name: 'Aisha Khan',
      passwordHash,
      isVerified: true,
      isActive: true,
    },
  });

  const rohan = await prisma.user.upsert({
    where: { email: 'rohan@demo.com' },
    update: {},
    create: {
      email: 'rohan@demo.com',
      name: 'Rohan Mehta',
      passwordHash,
      isVerified: true,
      isActive: true,
    },
  });

  const priya = await prisma.user.upsert({
    where: { email: 'priya@demo.com' },
    update: {},
    create: {
      email: 'priya@demo.com',
      name: 'Priya Sharma',
      passwordHash,
      isVerified: true,
      isActive: true,
    },
  });

  const meera = await prisma.user.upsert({
    where: { email: 'meera@demo.com' },
    update: {},
    create: {
      email: 'meera@demo.com',
      name: 'Meera Nair',
      passwordHash,
      isVerified: true,
      isActive: true,
    },
  });

  console.log('✅ Seeded 5 demo users');

  // ─── Demo Group: Flatmates ─────────────────────────────────────
  let flatmatesGroup = await prisma.group.findFirst({
    where: { name: 'Flatmates', createdBy: suresh.id },
  });

  if (!flatmatesGroup) {
    flatmatesGroup = await prisma.group.create({
      data: {
        name: 'Flatmates',
        description: 'Shared apartment expenses for flat no. 4B',
        createdBy: suresh.id,
        defaultCurrency: 'INR',
      },
    });
  }

  // Add members
  await prisma.groupMember.upsert({
    where: { groupId_userId: { groupId: flatmatesGroup.id, userId: suresh.id } },
    update: {},
    create: { groupId: flatmatesGroup.id, userId: suresh.id, role: 'OWNER' },
  });
  await prisma.groupMember.upsert({
    where: { groupId_userId: { groupId: flatmatesGroup.id, userId: aisha.id } },
    update: {},
    create: { groupId: flatmatesGroup.id, userId: aisha.id, role: 'ADMIN', invitedBy: suresh.id },
  });
  await prisma.groupMember.upsert({
    where: { groupId_userId: { groupId: flatmatesGroup.id, userId: rohan.id } },
    update: {},
    create: { groupId: flatmatesGroup.id, userId: rohan.id, role: 'MEMBER', invitedBy: suresh.id },
  });
  await prisma.groupMember.upsert({
    where: { groupId_userId: { groupId: flatmatesGroup.id, userId: priya.id } },
    update: {},
    create: { groupId: flatmatesGroup.id, userId: priya.id, role: 'MEMBER', invitedBy: aisha.id },
  });

  // Create chat room for the group
  await prisma.chatRoom.upsert({
    where: { groupId: flatmatesGroup.id },
    update: {},
    create: { groupId: flatmatesGroup.id },
  });

  console.log('✅ Seeded Flatmates group with 4 members');

  // ─── Demo Group: Goa Trip ──────────────────────────────────────
  let goaGroup = await prisma.group.findFirst({
    where: { name: 'Goa Trip', createdBy: aisha.id },
  });

  if (!goaGroup) {
    goaGroup = await prisma.group.create({
      data: {
        name: 'Goa Trip',
        description: 'December Goa vacation expenses',
        createdBy: aisha.id,
        defaultCurrency: 'INR',
      },
    });
  }

  await prisma.groupMember.upsert({
    where: { groupId_userId: { groupId: goaGroup.id, userId: aisha.id } },
    update: {},
    create: { groupId: goaGroup.id, userId: aisha.id, role: 'OWNER' },
  });
  await prisma.groupMember.upsert({
    where: { groupId_userId: { groupId: goaGroup.id, userId: suresh.id } },
    update: {},
    create: { groupId: goaGroup.id, userId: suresh.id, role: 'MEMBER', invitedBy: aisha.id },
  });
  await prisma.groupMember.upsert({
    where: { groupId_userId: { groupId: goaGroup.id, userId: rohan.id } },
    update: {},
    create: { groupId: goaGroup.id, userId: rohan.id, role: 'MEMBER', invitedBy: aisha.id },
  });
  await prisma.groupMember.upsert({
    where: { groupId_userId: { groupId: goaGroup.id, userId: meera.id } },
    update: {},
    create: { groupId: goaGroup.id, userId: meera.id, role: 'MEMBER', invitedBy: aisha.id },
  });

  await prisma.chatRoom.upsert({
    where: { groupId: goaGroup.id },
    update: {},
    create: { groupId: goaGroup.id },
  });

  console.log('✅ Seeded Goa Trip group with 4 members');

  // ─── Sample Expenses for Flatmates ────────────────────────────
  const existingExpenses = await prisma.expense.findMany({
    where: { groupId: flatmatesGroup.id },
  });

  if (existingExpenses.length === 0) {
    // Expense 1: Electricity Bill (Equal Split)
    const electricityExpense = await prisma.expense.create({
      data: {
        groupId: flatmatesGroup.id,
        paidBy: suresh.id,
        createdBy: suresh.id,
        title: 'Electricity Bill',
        description: 'Monthly electricity bill for November',
        amount: 2400,
        currencyId: inrCurrency.id,
        category: 'UTILITIES',
        date: new Date('2024-11-01'),
        splitType: 'EQUAL',
        status: 'ACTIVE',
        splits: {
          create: [
            { userId: suresh.id, amount: 600 },
            { userId: aisha.id, amount: 600 },
            { userId: rohan.id, amount: 600 },
            { userId: priya.id, amount: 600 },
          ],
        },
      },
    });

    // Expense 2: Groceries (Exact Split)
    await prisma.expense.create({
      data: {
        groupId: flatmatesGroup.id,
        paidBy: aisha.id,
        createdBy: aisha.id,
        title: 'Monthly Groceries',
        description: 'Big Bazaar shopping for the month',
        amount: 3200,
        currencyId: inrCurrency.id,
        category: 'FOOD',
        date: new Date('2024-11-05'),
        splitType: 'EXACT',
        status: 'ACTIVE',
        splits: {
          create: [
            { userId: suresh.id, amount: 1000 },
            { userId: aisha.id, amount: 800 },
            { userId: rohan.id, amount: 900 },
            { userId: priya.id, amount: 500 },
          ],
        },
      },
    });

    // Expense 3: Internet Bill (Percentage Split)
    await prisma.expense.create({
      data: {
        groupId: flatmatesGroup.id,
        paidBy: rohan.id,
        createdBy: rohan.id,
        title: 'Internet Bill',
        description: 'JioFiber 200 Mbps plan',
        amount: 1000,
        currencyId: inrCurrency.id,
        category: 'UTILITIES',
        date: new Date('2024-11-10'),
        splitType: 'PERCENTAGE',
        status: 'ACTIVE',
        splits: {
          create: [
            { userId: suresh.id, amount: 300, percentage: 30 },
            { userId: aisha.id, amount: 250, percentage: 25 },
            { userId: rohan.id, amount: 300, percentage: 30 },
            { userId: priya.id, amount: 150, percentage: 15 },
          ],
        },
      },
    });

    // Expense 4: Water Cans (Equal Split)
    await prisma.expense.create({
      data: {
        groupId: flatmatesGroup.id,
        paidBy: priya.id,
        createdBy: priya.id,
        title: 'Water Cans',
        description: '4 cans of drinking water',
        amount: 320,
        currencyId: inrCurrency.id,
        category: 'UTILITIES',
        date: new Date('2024-11-15'),
        splitType: 'EQUAL',
        status: 'ACTIVE',
        splits: {
          create: [
            { userId: suresh.id, amount: 80 },
            { userId: aisha.id, amount: 80 },
            { userId: rohan.id, amount: 80 },
            { userId: priya.id, amount: 80 },
          ],
        },
      },
    });

    // Expense 5: Dinner Out (Shares)
    await prisma.expense.create({
      data: {
        groupId: flatmatesGroup.id,
        paidBy: suresh.id,
        createdBy: suresh.id,
        title: 'Dinner at Barbeque Nation',
        description: 'Team dinner celebration',
        amount: 2800,
        currencyId: inrCurrency.id,
        category: 'FOOD',
        date: new Date('2024-11-20'),
        splitType: 'SHARES',
        status: 'ACTIVE',
        splits: {
          create: [
            { userId: suresh.id, amount: 1400, shares: 2 },
            { userId: aisha.id, amount: 700, shares: 1 },
            { userId: rohan.id, amount: 700, shares: 1 },
          ],
        },
      },
    });

    console.log('✅ Seeded 5 sample expenses for Flatmates');

    // ─── Audit Logs for Expenses ──────────────────────────────
    await prisma.auditLog.createMany({
      data: [
        {
          groupId: flatmatesGroup.id,
          userId: suresh.id,
          action: 'EXPENSE_CREATED',
          entityType: 'Expense',
          entityId: electricityExpense.id,
          newValue: { title: 'Electricity Bill', amount: 2400 },
        },
      ],
    });
  }

  // ─── Sample Chat Messages ──────────────────────────────────────
  const chatRoom = await prisma.chatRoom.findUnique({
    where: { groupId: flatmatesGroup.id },
  });

  if (chatRoom) {
    const existingMessages = await prisma.chatMessage.count({
      where: { roomId: chatRoom.id },
    });

    if (existingMessages === 0) {
      await prisma.chatMessage.createMany({
        data: [
          {
            roomId: chatRoom.id,
            senderId: suresh.id,
            content: 'Hey everyone! I paid the electricity bill. Please settle up! 💡',
            type: 'TEXT',
          },
          {
            roomId: chatRoom.id,
            senderId: aisha.id,
            content: 'Got it Suresh! Will transfer by tomorrow.',
            type: 'TEXT',
          },
          {
            roomId: chatRoom.id,
            senderId: rohan.id,
            content: 'I also paid the internet bill. Check the expenses tab 🌐',
            type: 'TEXT',
          },
          {
            roomId: chatRoom.id,
            senderId: priya.id,
            content: 'Thanks for managing everything guys! 🙏',
            type: 'TEXT',
          },
        ],
      });

      console.log('✅ Seeded sample chat messages');
    }
  }

  // ─── Sample Notifications ─────────────────────────────────────
  await prisma.notification.createMany({
    data: [
      {
        userId: aisha.id,
        groupId: flatmatesGroup.id,
        type: 'NEW_EXPENSE',
        title: 'New Expense Added',
        body: 'Suresh added "Electricity Bill" of ₹2,400',
        data: { expenseId: 'electricity_exp', amount: 2400 },
      },
      {
        userId: rohan.id,
        groupId: flatmatesGroup.id,
        type: 'NEW_EXPENSE',
        title: 'New Expense Added',
        body: 'Suresh added "Electricity Bill" of ₹2,400',
        data: { expenseId: 'electricity_exp', amount: 2400 },
      },
    ],
    skipDuplicates: true,
  });

  console.log('✅ Seeded notifications');
  console.log('\n🎉 Database seeding completed successfully!');
  console.log('\n📧 Demo credentials:');
  console.log('   Email: suresh@demo.com | Password: Password@123');
  console.log('   Email: aisha@demo.com  | Password: Password@123');
  console.log('   Email: rohan@demo.com  | Password: Password@123');
  console.log('   Email: priya@demo.com  | Password: Password@123');
  console.log('   Email: meera@demo.com  | Password: Password@123');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
