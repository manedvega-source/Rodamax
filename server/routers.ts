import { COOKIE_NAME } from "@shared/const";
import { TRPCError } from "@trpc/server";
import { contactMethods } from "./orderRules";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, mostradorProcedure, tecnicoProcedure, router } from "./_core/trpc";
import { z } from "zod";
import {
  getSystemRecords,
  getSystemRecordById,
  createSystemRecord,
  updateSystemRecord,
  deleteSystemRecord,
  logActivity,
  getActivityLog,
  getDashboardStats,
  getAllUsers,
  updateUserStatus,
  updateUserRole,
  deleteUser,
} from "./db";
import {
  getBanks,
  createBank,
  deleteBank,
  getIncomeCategories,
  createIncomeCategory,
  deleteIncomeCategory,
  getExpenseCategories,
  createExpenseCategory,
  deleteExpenseCategory,
  getPaymentTypes,
  createPaymentType,
  deletePaymentType,
  getReferralSources,
  createReferralSource,
  deleteReferralSource,
  getIncomes,
  createIncome,
  deleteIncome,
  getExpenses,
  createExpense,
  deleteExpense,
  getCashflowSummary,
  getBankBalances,
  getRecentMovements,
} from "./cashflow";
import { updateIncome, updateExpense, getFilteredReport, getClientsReport, getPaymentsReport, getDebtsReport, getQuotesReport, getChartsData, getChartsDataByYear } from "./cashflow";
import {
  getClients, getClientById, createClient, updateClient,
  getDevicesByClient, createDevice,
  getDeviceTypes, createDeviceType, deleteDeviceType,
  getFaultTypes, createFaultType, deleteFaultType,
  getOrderStatuses, createOrderStatus, deleteOrderStatus, updateOrderStatusOrder,
  getServiceOrders, getServiceOrderById, createServiceOrder,
  updateServiceOrderStatus, updateServiceOrderNotes,
  addOrderItem, deleteOrderItem,
  addOrderPayment, deleteOrderPayment,
  getDeviceModelsByType, getAllDeviceModels, createDeviceModel, deleteDeviceModel,
  getCatalogServices, createCatalogService, updateCatalogService, deleteCatalogService,
  getCatalogProducts, createCatalogProduct, updateCatalogProduct, deleteCatalogProduct,
  getServiceQualities, createServiceQuality, deleteServiceQuality,
  getServiceNames, createServiceName, deleteServiceName,
  generateAllServiceCombinations, getFullCatalogServicesForExport,
  bulkUpdateCatalogServices, bulkImportCatalogServices,
  updateServiceOrderFault, updateOrderItem, updateCatalogServicePrice,
  getProductNames, createProductName, deleteProductName,
  getOrderTickets, addOrderTicket, createWarrantyOrder, toggleNoRepair, authorizeOrder, authorizeDiagnosticOrder, updateOrderBusinessDays, unauthorizeOrder, quoteOrder, unquoteOrder, deleteServiceOrder, clearCatalogServices, getOrderPhotos, addOrderPhoto, deleteOrderPhoto,
  getCatalogDiagnostics, createCatalogDiagnostic, updateCatalogDiagnostic, deleteCatalogDiagnostic, generateDiagnosticCombinations,
  getCatalogPackages, createCatalogPackage, updateCatalogPackage, deleteCatalogPackage,
  getOrdersByClient,
} from "./orders";
import {
  getStockCategories, createStockCategory, deleteStockCategory,
  getSuppliers, createSupplier, deleteSupplier,
  getStockProducts, createStockProduct, updateStockProduct, deleteStockProduct, bulkImportStock, bulkUpdateStock,
  addStockQuantity,
  getCounterSales, getCounterSaleById, createCounterSale, addCounterSalePayment,
  updateCounterSale, deleteCounterSale,
} from "./sales";
import { convertQuoteToOrder, createQuote, createQuoteFromDiagnosticOrder, getQuoteById, getQuoteBySourceOrderId, getQuotes } from "./quotes";

export const appRouter = router({
  system: systemRouter,

  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  dashboard: router({
    stats: protectedProcedure.query(async () => {
      return getDashboardStats();
    }),
  }),

  records: router({
    list: protectedProcedure
      .input(
        z.object({
          status: z.string().optional(),
          category: z.string().optional(),
          search: z.string().optional(),
          limit: z.number().min(1).max(100).optional(),
          offset: z.number().min(0).optional(),
        }).optional()
      )
      .query(async ({ input }) => {
        return getSystemRecords(input ?? {});
      }),

    getById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        return getSystemRecordById(input.id);
      }),

    create: protectedProcedure
      .input(
        z.object({
          title: z.string().min(1).max(255),
          description: z.string().optional(),
          category: z.string().max(100).optional(),
          status: z.enum(["active", "inactive", "archived"]).optional(),
          priority: z.enum(["low", "medium", "high", "critical"]).optional(),
          metadata: z.any().optional(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const id = await createSystemRecord({
          ...input,
          createdBy: ctx.user.id,
        });
        await logActivity({
          userId: ctx.user.id,
          action: "create_record",
          entityType: "system_record",
          entityId: id,
          details: `Creó registro: ${input.title}`,
        });
        return { id };
      }),

    update: protectedProcedure
      .input(
        z.object({
          id: z.number(),
          title: z.string().min(1).max(255).optional(),
          description: z.string().optional(),
          category: z.string().max(100).optional(),
          status: z.enum(["active", "inactive", "archived"]).optional(),
          priority: z.enum(["low", "medium", "high", "critical"]).optional(),
          metadata: z.any().optional(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const { id, ...data } = input;
        await updateSystemRecord(id, { ...data, updatedBy: ctx.user.id });
        await logActivity({
          userId: ctx.user.id,
          action: "update_record",
          entityType: "system_record",
          entityId: id,
          details: `Actualizó registro #${id}`,
        });
        return { success: true };
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        await deleteSystemRecord(input.id);
        await logActivity({
          userId: ctx.user.id,
          action: "delete_record",
          entityType: "system_record",
          entityId: input.id,
          details: `Eliminó registro #${input.id}`,
        });
        return { success: true };
      }),
  }),

  activity: router({
    list: protectedProcedure
      .input(
        z.object({
          userId: z.number().optional(),
          limit: z.number().min(1).max(100).optional(),
          offset: z.number().min(0).optional(),
        }).optional()
      )
      .query(async ({ input }) => {
        return getActivityLog(input ?? {});
      }),
  }),

  // ─── Flujo Financiero ────────────────────────────────────────────────────

  catalogs: router({
    banks: router({
      list: protectedProcedure.query(async () => getBanks()),
      create: protectedProcedure
        .input(z.object({ name: z.string().min(1).max(100) }))
        .mutation(async ({ input }) => {
          const id = await createBank(input.name);
          return { id };
        }),
      delete: protectedProcedure
        .input(z.object({ id: z.number() }))
        .mutation(async ({ input }) => {
          await deleteBank(input.id);
          return { success: true };
        }),
    }),
    incomeCategories: router({
      list: protectedProcedure.query(async () => getIncomeCategories()),
      create: protectedProcedure
        .input(z.object({ name: z.string().min(1).max(100) }))
        .mutation(async ({ input }) => {
          const id = await createIncomeCategory(input.name);
          return { id };
        }),
      delete: protectedProcedure
        .input(z.object({ id: z.number() }))
        .mutation(async ({ input }) => {
          await deleteIncomeCategory(input.id);
          return { success: true };
        }),
    }),
    expenseCategories: router({
      list: protectedProcedure.query(async () => getExpenseCategories()),
      create: protectedProcedure
        .input(z.object({ name: z.string().min(1).max(100) }))
        .mutation(async ({ input }) => {
          const id = await createExpenseCategory(input.name);
          return { id };
        }),
      delete: protectedProcedure
        .input(z.object({ id: z.number() }))
        .mutation(async ({ input }) => {
          await deleteExpenseCategory(input.id);
          return { success: true };
        }),
    }),
    paymentTypes: router({
      list: protectedProcedure.query(async () => getPaymentTypes()),
      create: protectedProcedure
        .input(z.object({ name: z.string().min(1).max(100) }))
        .mutation(async ({ input }) => {
          const id = await createPaymentType(input.name);
          return { id };
        }),
      delete: protectedProcedure
        .input(z.object({ id: z.number() }))
        .mutation(async ({ input }) => {
          await deletePaymentType(input.id);
          return { success: true };
        }),
    }),
  }),

  referralSources: router({
    list: protectedProcedure.query(async () => getReferralSources()),
    create: protectedProcedure
      .input(z.object({ name: z.string().min(1).max(100) }))
      .mutation(async ({ input }) => {
        const id = await createReferralSource(input.name);
        return { id };
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await deleteReferralSource(input.id);
        return { success: true };
      }),
  }),

  incomes: router({
    list: protectedProcedure
      .input(
        z.object({
          startDate: z.string().optional(),
          endDate: z.string().optional(),
        }).optional()
      )
      .query(async ({ input }) => {
        return getIncomes({
          startDate: input?.startDate ? new Date(input.startDate) : undefined,
          endDate: input?.endDate ? new Date(input.endDate) : undefined,
        });
      }),
    create: protectedProcedure
      .input(
        z.object({
          date: z.string(),
          bankId: z.number(),
          categoryId: z.number(),
          paymentTypeId: z.number(),
          amount: z.number().min(1),
          concept: z.string().min(1).max(255),
        })
      )
      .mutation(async ({ input, ctx }) => {
        if (ctx.user.role !== "admin") { const minDate = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000); minDate.setHours(0,0,0,0); if (new Date(input.date) < minDate) throw new TRPCError({ code: "BAD_REQUEST", message: "Solo puedes registrar fechas de los últimos 3 días" }); }
        const id = await createIncome({
          date: new Date(input.date),
          bankId: input.bankId,
          categoryId: input.categoryId,
          paymentTypeId: input.paymentTypeId,
          amount: input.amount,
          concept: input.concept,
          createdBy: ctx.user.id,
        });
        return { id };
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await deleteIncome(input.id);
        return { success: true };
      }),
    update: protectedProcedure
      .input(
        z.object({
          id: z.number(),
          date: z.string().optional(),
          bankId: z.number().optional(),
          categoryId: z.number().optional(),
          paymentTypeId: z.number().optional(),
          amount: z.number().min(1).optional(),
          concept: z.string().min(1).max(255).optional(),
        })
      )
      .mutation(async ({ input }) => {
        const { id, ...data } = input;
        const updateData: any = { ...data };
        if (data.date) updateData.date = new Date(data.date);
        await updateIncome(id, updateData);
        return { success: true };
      }),
  }),

  expenses: router({
    list: protectedProcedure
      .input(
        z.object({
          startDate: z.string().optional(),
          endDate: z.string().optional(),
        }).optional()
      )
      .query(async ({ input }) => {
        return getExpenses({
          startDate: input?.startDate ? new Date(input.startDate) : undefined,
          endDate: input?.endDate ? new Date(input.endDate) : undefined,
        });
      }),
    create: protectedProcedure
      .input(
        z.object({
          date: z.string(),
          bankId: z.number(),
          categoryId: z.number(),
          amount: z.number().min(1),
          concept: z.string().min(1).max(255),
        })
      )
      .mutation(async ({ input, ctx }) => {
        if (ctx.user.role !== "admin") { const minDate = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000); minDate.setHours(0,0,0,0); if (new Date(input.date) < minDate) throw new TRPCError({ code: "BAD_REQUEST", message: "Solo puedes registrar fechas de los últimos 3 días" }); }
        const id = await createExpense({
          date: new Date(input.date),
          bankId: input.bankId,
          categoryId: input.categoryId,
          amount: input.amount,
          concept: input.concept,
          createdBy: ctx.user.id,
        });
        return { id };
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await deleteExpense(input.id);
        return { success: true };
      }),
    update: protectedProcedure
      .input(
        z.object({
          id: z.number(),
          date: z.string().optional(),
          bankId: z.number().optional(),
          categoryId: z.number().optional(),
          amount: z.number().min(1).optional(),
          concept: z.string().min(1).max(255).optional(),
        })
      )
      .mutation(async ({ input }) => {
        const { id, ...data } = input;
        const updateData: any = { ...data };
        if (data.date) updateData.date = new Date(data.date);
        await updateExpense(id, updateData);
        return { success: true };
      }),
  }),

  cashflow: router({
    summary: protectedProcedure
      .input(
        z.object({
          startDate: z.string(),
          endDate: z.string(),
        })
      )
      .query(async ({ input }) => {
        return getCashflowSummary(new Date(input.startDate), new Date(input.endDate));
      }),
    bankBalances: protectedProcedure
      .input(
        z.object({
          startDate: z.string(),
          endDate: z.string(),
        })
      )
      .query(async ({ input }) => {
        return getBankBalances(new Date(input.startDate), new Date(input.endDate));
      }),
    recentMovements: protectedProcedure
      .input(z.object({ limit: z.number().min(1).max(50).optional() }).optional())
      .query(async ({ input }) => {
        return getRecentMovements(input?.limit ?? 10);
      }),
    report: protectedProcedure
      .input(
        z.object({
          startDate: z.string(),
          endDate: z.string(),
          type: z.enum(["income", "expense"]),
          categoryIds: z.array(z.number()).optional(),
          bankIds: z.array(z.number()).optional(),
        })
      )
      .query(async ({ input }) => {
        return getFilteredReport({
          startDate: new Date(input.startDate),
          endDate: new Date(input.endDate),
          type: input.type,
          categoryIds: input.categoryIds,
          bankIds: input.bankIds,
        });
      }),
    clientsReport: protectedProcedure
      .input(z.object({
        startDate: z.string(),
        endDate: z.string(),
        referralSource: z.string().optional(),
      }))
      .query(async ({ input }) => {
        return getClientsReport({
          startDate: new Date(input.startDate),
          endDate: new Date(input.endDate),
          referralSource: input.referralSource,
        });
      }),
    paymentsReport: protectedProcedure
      .input(z.object({
        startDate: z.string(),
        endDate: z.string(),
      }))
      .query(async ({ input }) => {
        return getPaymentsReport({
          startDate: new Date(input.startDate),
          endDate: new Date(input.endDate),
        });
      }),
    debtsReport: protectedProcedure
      .query(async () => {
        return getDebtsReport({});
      }),
    quotesReport: protectedProcedure
      .input(z.object({
        startDate: z.string(),
        endDate: z.string(),
      }))
      .query(async ({ input }) => {
        return getQuotesReport({
          startDate: new Date(input.startDate),
          endDate: new Date(input.endDate),
        });
      }),
    chartsData: protectedProcedure
      .input(z.object({
        year: z.number().int().min(2020).max(2100),
        month: z.number().int().min(1).max(12),
      }))
      .query(async ({ input }) => {
        return getChartsData({ year: input.year, month: input.month });
      }),
    chartsDataByYear: protectedProcedure
      .input(z.object({
        year: z.number().int().min(2020).max(2100),
      }))
      .query(async ({ input }) => {
        return getChartsDataByYear({ year: input.year });
      }),
  }),
  // ─── Gestión de Usuarios (Admin) ────────────────────────────────────────

  users: router({
    list: protectedProcedure.query(async () => {
      return getAllUsers();
    }),
    updateStatus: protectedProcedure
      .input(z.object({
        id: z.number(),
        status: z.enum(["approved", "pending", "blocked"]),
      }))
      .mutation(async ({ input }) => {
        await updateUserStatus(input.id, input.status);
        return { success: true };
      }),
    updateRole: protectedProcedure
      .input(z.object({
        id: z.number(),
        role: z.enum(["user", "admin", "mostrador", "tecnico"]),
      }))
      .mutation(async ({ input }) => {
        await updateUserRole(input.id, input.role);
        return { success: true };
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await deleteUser(input.id);
        return { success: true };
      }),
  }),

  // ─── Órdenes de Servicio ──────────────────────────────────────────────────

  clients: router({
    list: protectedProcedure
      .input(z.object({ search: z.string().optional() }).optional())
      .query(async ({ input }) => getClients(input?.search)),
    getById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => getClientById(input.id)),
    create: protectedProcedure
      .input(z.object({
        name: z.string().min(1).max(255),
        phone: z.string().max(20).refine((value) => value.replace(/[^\d]/g, "").length >= 7, "El teléfono debe contener al menos 7 dígitos"),
        phone2: z.string().max(20).optional(),
        contactMethod: z.enum(contactMethods),
        email: z.string().max(320).optional(),
        address: z.string().optional(),
        notes: z.string().optional(),
        referralSource: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        const id = await createClient(input);
        return { id };
      }),
    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        name: z.string().min(1).max(255).optional(),
        phone: z.string().max(20).refine((value) => value.replace(/[^\d]/g, "").length >= 7, "El teléfono debe contener al menos 7 dígitos").optional(),
        phone2: z.string().max(20).optional(),
        contactMethod: z.enum(contactMethods).optional(),
        email: z.string().max(320).optional(),
        address: z.string().optional(),
        notes: z.string().optional(),
        referralSource: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        const { id, ...data } = input;
        await updateClient(id, data);
        return { success: true };
      }),
    orderHistory: protectedProcedure
      .input(z.object({ clientId: z.number() }))
      .query(async ({ input }) => getOrdersByClient(input.clientId)),
  }),

  devices: router({
    byClient: protectedProcedure
      .input(z.object({ clientId: z.number() }))
      .query(async ({ input }) => getDevicesByClient(input.clientId)),
    create: protectedProcedure
      .input(z.object({
        clientId: z.number(),
        deviceTypeId: z.number().optional(),
        model: z.string().max(150).optional(),
        serial: z.string().max(100).optional(),
        color: z.string().max(50).optional(),
        passcode: z.string().max(100).optional(),
        physicalCondition: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        const id = await createDevice(input);
        return { id };
      }),
  }),

  serviceCatalogs: router({
    deviceTypes: router({
      list: protectedProcedure.query(async () => getDeviceTypes()),
      create: protectedProcedure
        .input(z.object({ name: z.string().min(1).max(100) }))
        .mutation(async ({ input }) => {
          const id = await createDeviceType(input.name);
          return { id };
        }),
      delete: protectedProcedure
        .input(z.object({ id: z.number() }))
        .mutation(async ({ input }) => {
          await deleteDeviceType(input.id);
          return { success: true };
        }),
    }),
    faultTypes: router({
      list: protectedProcedure.query(async () => getFaultTypes()),
      create: protectedProcedure
        .input(z.object({ name: z.string().min(1).max(150) }))
        .mutation(async ({ input }) => {
          const id = await createFaultType(input.name);
          return { id };
        }),
      delete: protectedProcedure
        .input(z.object({ id: z.number() }))
        .mutation(async ({ input }) => {
          await deleteFaultType(input.id);
          return { success: true };
        }),
    }),
    orderStatuses: router({
      list: protectedProcedure.query(async () => getOrderStatuses()),
      create: protectedProcedure
        .input(z.object({
          name: z.string().min(1).max(100),
          color: z.string().max(20).optional(),
          sortOrder: z.number().optional(),
        }))
        .mutation(async ({ input }) => {
          const id = await createOrderStatus(input.name, input.color ?? "#6b7280", input.sortOrder ?? 0);
          return { id };
        }),
      delete: protectedProcedure
        .input(z.object({ id: z.number() }))
        .mutation(async ({ input }) => {
          await deleteOrderStatus(input.id);
          return { success: true };
        }),
      updateOrder: protectedProcedure
        .input(z.object({ items: z.array(z.object({ id: z.number(), sortOrder: z.number() })) }))
        .mutation(async ({ input }) => updateOrderStatusOrder(input.items)),
    }),
    deviceModels: router({
      byType: protectedProcedure
        .input(z.object({ deviceTypeId: z.number() }))
        .query(async ({ input }) => getDeviceModelsByType(input.deviceTypeId)),
      list: protectedProcedure.query(async () => getAllDeviceModels()),
      create: protectedProcedure
        .input(z.object({ deviceTypeId: z.number(), name: z.string().min(1).max(150) }))
        .mutation(async ({ input }) => {
          const id = await createDeviceModel(input.deviceTypeId, input.name);
          return { id };
        }),
      delete: protectedProcedure
        .input(z.object({ id: z.number() }))
        .mutation(async ({ input }) => {
          await deleteDeviceModel(input.id);
          return { success: true };
        }),
    }),
    services: router({
      list: protectedProcedure
        .input(z.object({ deviceTypeId: z.number().optional(), deviceModelId: z.number().optional() }).optional())
        .query(async ({ input }) => getCatalogServices(input?.deviceTypeId, input?.deviceModelId)),
      create: protectedProcedure
        .input(z.object({
          serviceNameId: z.number(),
          deviceTypeId: z.number(),
          deviceModelId: z.number(),
          qualityId: z.number(),
          description: z.string().optional(),
          price: z.number().min(0),
        }))
        .mutation(async ({ input }) => {
          const id = await createCatalogService(input);
          return { id };
        }),
      update: protectedProcedure
        .input(z.object({ id: z.number(), description: z.string().optional(), price: z.number().min(0).optional() }))
        .mutation(async ({ input }) => {
          await updateCatalogService(input.id, { description: input.description, price: input.price });
          return { success: true };
        }),
      delete: protectedProcedure
        .input(z.object({ id: z.number() }))
        .mutation(async ({ input }) => {
          await deleteCatalogService(input.id);
          return { success: true };
        }),
      generateAll: protectedProcedure.mutation(async () => {
        return generateAllServiceCombinations();
      }),
      export: protectedProcedure.query(async () => {
        return getFullCatalogServicesForExport();
      }),
      bulkUpdate: protectedProcedure
        .input(z.object({
          updates: z.array(z.object({ id: z.number(), price: z.number(), description: z.string().optional() })),
        }))
        .mutation(async ({ input }) => {
          return bulkUpdateCatalogServices(input.updates);
        }),
      bulkImport: protectedProcedure
        .input(z.object({
          entries: z.array(z.object({
            serviceNameId: z.number(),
            deviceTypeId: z.number(),
            deviceModelId: z.number(),
            qualityId: z.number(),
            description: z.string().optional(),
            price: z.number(),
          })),
        }))
        .mutation(async ({ input }) => {
          return bulkImportCatalogServices(input.entries);
        }),
      clear: protectedProcedure.mutation(async () => clearCatalogServices()),
    }),
    qualities: router({
      list: protectedProcedure.query(async () => getServiceQualities()),
      create: protectedProcedure
        .input(z.object({ name: z.string().min(1).max(100) }))
        .mutation(async ({ input }) => {
          const id = await createServiceQuality(input.name);
          return { id };
        }),
      delete: protectedProcedure
        .input(z.object({ id: z.number() }))
        .mutation(async ({ input }) => {
          await deleteServiceQuality(input.id);
          return { success: true };
        }),
    }),
    serviceNames: router({
      list: protectedProcedure.query(async () => getServiceNames()),
      create: protectedProcedure
        .input(z.object({ name: z.string().min(1).max(255) }))
        .mutation(async ({ input }) => {
          const id = await createServiceName(input.name);
          return { id };
        }),
      delete: protectedProcedure
        .input(z.object({ id: z.number() }))
        .mutation(async ({ input }) => {
          await deleteServiceName(input.id);
          return { success: true };
        }),
    }),
    products: router({
      list: protectedProcedure.query(async () => getCatalogProducts()),
      create: protectedProcedure
        .input(z.object({ productNameId: z.number(), price: z.number().min(0), description: z.string().optional() }))
        .mutation(async ({ input }) => {
          const id = await createCatalogProduct(input.productNameId, input.price, input.description);
          return { id };
        }),
      update: protectedProcedure
        .input(z.object({ id: z.number(), productNameId: z.number().optional(), price: z.number().min(0).optional(), description: z.string().optional() }))
        .mutation(async ({ input }) => {
          const { id, ...data } = input;
          await updateCatalogProduct(id, data);
          return { success: true };
        }),
      delete: protectedProcedure
        .input(z.object({ id: z.number() }))
        .mutation(async ({ input }) => {
          await deleteCatalogProduct(input.id);
          return { success: true };
        }),
    }),
    productNames: router({
      list: protectedProcedure.query(async () => getProductNames()),
      create: protectedProcedure
        .input(z.object({ name: z.string().min(1).max(255) }))
        .mutation(async ({ input }) => {
          const id = await createProductName(input.name);
          return { id };
        }),
      delete: protectedProcedure
        .input(z.object({ id: z.number() }))
        .mutation(async ({ input }) => {
          await deleteProductName(input.id);
          return { success: true };
        }),
    }),
    diagnostics: router({
      list: protectedProcedure.query(async () => getCatalogDiagnostics()),
      create: protectedProcedure
        .input(z.object({ deviceTypeId: z.number(), price: z.number().min(0) }))
        .mutation(async ({ input }) => {
          const id = await createCatalogDiagnostic(input.deviceTypeId, input.price);
          return { id };
        }),
      update: protectedProcedure
        .input(z.object({ id: z.number(), price: z.number().min(0) }))
        .mutation(async ({ input }) => {
          await updateCatalogDiagnostic(input.id, input.price);
          return { success: true };
        }),
      delete: protectedProcedure
        .input(z.object({ id: z.number() }))
        .mutation(async ({ input }) => {
          await deleteCatalogDiagnostic(input.id);
          return { success: true };
        }),
      generateAll: protectedProcedure.mutation(async () => {
        return generateDiagnosticCombinations();
      }),
    }),
    packages: router({
      list: protectedProcedure.query(async () => getCatalogPackages()),
      create: protectedProcedure
        .input(z.object({ name: z.string().min(1).max(255), description: z.string().optional(), price: z.number().min(0) }))
        .mutation(async ({ input }) => {
          const id = await createCatalogPackage(input);
          return { id };
        }),
      update: protectedProcedure
        .input(z.object({ id: z.number(), name: z.string().min(1).max(255).optional(), description: z.string().optional(), price: z.number().min(0).optional() }))
        .mutation(async ({ input }) => {
          const { id, ...data } = input;
          await updateCatalogPackage(id, data);
          return { success: true };
        }),
      delete: protectedProcedure
        .input(z.object({ id: z.number() }))
        .mutation(async ({ input }) => {
          await deleteCatalogPackage(input.id);
          return { success: true };
        }),
    }),
  }),

  orders: router({
    list: protectedProcedure
      .input(z.object({
        statusId: z.number().optional(),
        search: z.string().optional(),
        startDate: z.string().optional(),
        endDate: z.string().optional(),
        limit: z.number().min(1).max(100).optional(),
        offset: z.number().min(0).optional(),
        isWarranty: z.boolean().optional(),
      }).optional())
      .query(async ({ input }) => getServiceOrders({
        ...input,
        startDate: input?.startDate ? new Date(input.startDate) : undefined,
        endDate: input?.endDate ? new Date(input.endDate) : undefined,
      })),
    getById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => getServiceOrderById(input.id)),
    create: protectedProcedure
      .input(z.object({
        clientId: z.number(),
        deviceId: z.number(),
        faultDescription: z.string().min(1),
        notes: z.string().optional(),
        orderKind: z.enum(["service", "package", "diagnostic"]),
        businessDays: z.number().int().positive().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        return createServiceOrder({ ...input, createdBy: ctx.user.id });
      }),
    updateStatus: protectedProcedure
      .input(z.object({ id: z.number(), statusId: z.number() }))
      .mutation(async ({ input }) => {
        await updateServiceOrderStatus(input.id, input.statusId);
        return { success: true };
      }),
    updateNotes: protectedProcedure
      .input(z.object({ id: z.number(), notes: z.string() }))
      .mutation(async ({ input }) => {
        await updateServiceOrderNotes(input.id, input.notes);
        return { success: true };
      }),
    updateFault: protectedProcedure
      .input(z.object({ id: z.number(), faultDescription: z.string().min(1) }))
      .mutation(async ({ input }) => {
        await updateServiceOrderFault(input.id, input.faultDescription);
        return { success: true };
      }),
    updateBusinessDays: protectedProcedure
      .input(z.object({ id: z.number(), businessDays: z.number().int().positive() }))
      .mutation(async ({ input }) => updateOrderBusinessDays(input.id, input.businessDays)),
    authorizeDiagnostic: protectedProcedure
      .input(z.object({
        orderId: z.number(),
        businessDays: z.number().int().positive(),
        items: z.array(z.object({
          itemType: z.enum(["service", "product", "package"]),
          catalogItemId: z.number().optional(),
          concept: z.string().min(1).max(255),
          quantity: z.number().int().positive(),
          unitPrice: z.number().int().min(0),
        })).min(1),
      }))
      .mutation(async ({ input }) => authorizeDiagnosticOrder(input.orderId, input.businessDays, input.items)),
    updateItem: protectedProcedure
      .input(z.object({ id: z.number(), concept: z.string().optional(), quantity: z.number().optional(), unitPrice: z.number().optional() }))
      .mutation(async ({ input }) => {
        const { id, ...data } = input;
        await updateOrderItem(id, data);
        return { success: true };
      }),
    updateCatalogPrice: protectedProcedure
      .input(z.object({ serviceNameId: z.number(), deviceTypeId: z.number(), deviceModelId: z.number(), qualityId: z.number(), price: z.number() }))
      .mutation(async ({ input }) => {
        await updateCatalogServicePrice(input.serviceNameId, input.deviceTypeId, input.deviceModelId, input.qualityId, input.price);
        return { success: true };
      }),
    addItem: protectedProcedure
      .input(z.object({
        orderId: z.number(),
        concept: z.string().min(1).max(255),
        quantity: z.number().min(1),
        unitPrice: z.number().min(0),
        itemType: z.enum(["service", "product", "diagnostic", "package"]),
        catalogItemId: z.number().optional(),
      }))
      .mutation(async ({ input }) => {
        const id = await addOrderItem(input);
        return { id };
      }),
    deleteItem: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await deleteOrderItem(input.id);
        return { success: true };
      }),
    addPayment: protectedProcedure
      .input(z.object({
        orderId: z.number(),
        amount: z.number().min(1),
        bankId: z.number(),
        date: z.string(),
        folio: z.string(),
        incomeCategoryId: z.number(),
        paymentTypeId: z.number(),
      }))
      .mutation(async ({ input, ctx }) => {
        // Validate that payment doesn't exceed pending balance
        const order = await getServiceOrderById(input.orderId);
        if (!order) throw new TRPCError({ code: 'NOT_FOUND', message: 'Orden no encontrada' });
        
        const balance = (order.totalAmount ?? 0) - (order.totalPaid ?? 0);
        if (input.amount > balance) {
          throw new TRPCError({ 
            code: 'BAD_REQUEST', 
            message: `El monto no puede exceder el saldo pendiente de $${(balance / 100).toFixed(2)}` 
          });
        }
        
        return addOrderPayment({
          ...input,
          date: new Date(input.date),
          createdBy: ctx.user.id,
        });
      }),
    deletePayment: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await deleteOrderPayment(input.id);
        return { success: true };
      }),
  }),

  quotes: router({
    list: protectedProcedure
      .input(z.object({
        search: z.string().optional(),
        status: z.enum(["pending", "converted", "cancelled"]).optional(),
        startDate: z.string().optional(),
        endDate: z.string().optional(),
      }).optional())
      .query(({ input }) => getQuotes({
        search: input?.search,
        status: input?.status,
        startDate: input?.startDate ? new Date(input.startDate) : undefined,
        endDate: input?.endDate ? new Date(input.endDate) : undefined,
      })),
    getById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(({ input }) => getQuoteById(input.id)),
    bySourceOrder: protectedProcedure
      .input(z.object({ orderId: z.number() }))
      .query(({ input }) => getQuoteBySourceOrderId(input.orderId)),
    create: protectedProcedure
      .input(z.object({
        clientId: z.number(),
        deviceId: z.number(),
        sourceOrderId: z.number().optional(),
        faultDescription: z.string().min(1),
        notes: z.string().optional(),
        items: z.array(z.object({
          itemType: z.enum(["service", "product", "diagnostic", "package"]),
          catalogItemId: z.number().optional(),
          concept: z.string().min(1).max(255),
          quantity: z.number().int().positive(),
          unitPrice: z.number().int().min(0),
        })).min(1),
      }))
      .mutation(({ input, ctx }) => createQuote({ ...input, createdBy: ctx.user.id })),
    createFromDiagnostic: protectedProcedure
      .input(z.object({
        orderId: z.number(),
        items: z.array(z.object({
          itemType: z.enum(["service", "product", "package"]),
          catalogItemId: z.number().optional(),
          concept: z.string().min(1).max(255),
          quantity: z.number().int().positive(),
          unitPrice: z.number().int().min(0),
        })).min(1),
      }))
      .mutation(({ input, ctx }) => createQuoteFromDiagnosticOrder({ ...input, createdBy: ctx.user.id })),
    convert: protectedProcedure
      .input(z.object({ quoteId: z.number(), businessDays: z.number().int().positive().optional() }))
      .mutation(({ input, ctx }) => convertQuoteToOrder(input.quoteId, input.businessDays, ctx.user.id)),
  }),


  // ===== STOCK & COUNTER SALES =====
  stock: router({
    categories: router({
      list: protectedProcedure.query(() => getStockCategories()),
      create: protectedProcedure.input(z.object({ name: z.string() })).mutation(({ input }) => createStockCategory(input.name)),
      delete: protectedProcedure.input(z.object({ id: z.number() })).mutation(({ input }) => deleteStockCategory(input.id)),
    }),
    suppliers: router({
      list: protectedProcedure.query(() => getSuppliers()),
      create: protectedProcedure.input(z.object({ name: z.string() })).mutation(({ input }) => createSupplier(input.name)),
      delete: protectedProcedure.input(z.object({ id: z.number() })).mutation(({ input }) => deleteSupplier(input.id)),
    }),
    products: router({
      list: protectedProcedure.query(() => getStockProducts()),
      create: protectedProcedure.input(z.object({ description: z.string(), categoryId: z.number().optional(), supplierId: z.number().optional(), quantity: z.number(), cost: z.number(), publicPrice: z.number(), partNumber: z.string().optional(), model: z.string().optional() })).mutation(({ input }) => createStockProduct(input)),
      update: protectedProcedure.input(z.object({ id: z.number(), description: z.string().optional(), categoryId: z.number().nullable().optional(), supplierId: z.number().nullable().optional(), quantity: z.number().optional(), cost: z.number().optional(), publicPrice: z.number().optional(), partNumber: z.string().nullable().optional(), model: z.string().nullable().optional() })).mutation(({ input }) => { const { id, ...data } = input; return updateStockProduct(id, data); }),
      delete: protectedProcedure.input(z.object({ id: z.number() })).mutation(({ input }) => deleteStockProduct(input.id)),
      addQuantity: protectedProcedure.input(z.object({ id: z.number(), quantity: z.number().min(1) })).mutation(({ input }) => addStockQuantity(input.id, input.quantity)),
      bulkImport: protectedProcedure.input(z.object({ items: z.array(z.object({ description: z.string(), categoryId: z.number().optional(), supplierId: z.number().optional(), quantity: z.number(), cost: z.number(), publicPrice: z.number() })) })).mutation(({ input }) => bulkImportStock(input.items)),
      bulkUpdate: protectedProcedure.input(z.object({ items: z.array(z.object({ id: z.number(), description: z.string().optional(), categoryId: z.number().optional(), supplierId: z.number().optional(), quantity: z.number().optional(), cost: z.number().optional(), publicPrice: z.number().optional() })) })).mutation(({ input }) => bulkUpdateStock(input.items)),
    }),
  }),

  sales: router({
    list: protectedProcedure.query(() => getCounterSales()),
    getById: protectedProcedure.input(z.object({ id: z.number() })).query(({ input }) => getCounterSaleById(input.id)),
    create: protectedProcedure.input(z.object({ clientId: z.number().optional(), items: z.array(z.object({ stockProductId: z.number().optional(), concept: z.string(), quantity: z.number(), unitPrice: z.number() })) })).mutation(({ input, ctx }) => createCounterSale({ ...input, createdBy: ctx.user.id })),
    addPayment: protectedProcedure.input(z.object({ saleId: z.number(), amount: z.number(), bankId: z.number(), date: z.string().optional() })).mutation(async ({ input, ctx }) => {
      const sale = await getCounterSaleById(input.saleId);
      if (!sale) throw new TRPCError({ code: 'NOT_FOUND', message: 'Venta no encontrada' });
      const pending = sale.total - sale.totalPaid;
      if (input.amount > pending) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: `El monto no puede exceder el saldo pendiente de $${(pending / 100).toFixed(2)}` });
      }
      return addCounterSalePayment({ ...input, userId: ctx.user.id });
    }),
    update: protectedProcedure.input(z.object({
      id: z.number(),
      clientId: z.number().optional().nullable(),
      items: z.array(z.object({ stockProductId: z.number().optional(), concept: z.string(), quantity: z.number(), unitPrice: z.number() })),
    })).mutation(({ input, ctx }) => {
      if (ctx.user.role !== 'admin') throw new TRPCError({ code: 'FORBIDDEN', message: 'Solo administradores pueden editar ventas' });
      return updateCounterSale(input.id, { clientId: input.clientId, items: input.items });
    }),
    delete: protectedProcedure.input(z.object({ id: z.number() })).mutation(({ input, ctx }) => {
      if (ctx.user.role !== 'admin') throw new TRPCError({ code: 'FORBIDDEN', message: 'Solo administradores pueden eliminar ventas' });
      return deleteCounterSale(input.id);
    }),
  }),


  // Tickets (bitácora)
  tickets: router({
    list: protectedProcedure.input(z.object({ orderId: z.number() })).query(({ input }) => getOrderTickets(input.orderId)),
    add: protectedProcedure.input(z.object({ orderId: z.number(), message: z.string() })).mutation(({ input, ctx }) => addOrderTicket({ ...input, createdBy: ctx.user.id, createdByName: ctx.user.name || undefined })),
  }),

  // Garantía y sin reparación
  warranty: router({
    create: protectedProcedure.input(z.object({ parentOrderId: z.number() })).mutation(({ input, ctx }) => createWarrantyOrder(input.parentOrderId, ctx.user.id)),
  }),
  noRepair: router({
    toggle: protectedProcedure.input(z.object({ orderId: z.number(), value: z.boolean() })).mutation(({ input }) => toggleNoRepair(input.orderId, input.value)),
  }),
  authorize: router({
    set: protectedProcedure.input(z.object({ orderId: z.number(), deliveryDate: z.string() })).mutation(({ input }) => authorizeOrder(input.orderId, new Date(input.deliveryDate))),
    unset: protectedProcedure.input(z.object({ orderId: z.number() })).mutation(({ input }) => unauthorizeOrder(input.orderId)),
  }),
  quote: router({
    set: protectedProcedure.input(z.object({ orderId: z.number() })).mutation(({ input }) => quoteOrder(input.orderId)),
    unset: protectedProcedure.input(z.object({ orderId: z.number() })).mutation(({ input }) => unquoteOrder(input.orderId)),
  }),
  deleteOrder: router({
    delete: protectedProcedure.input(z.object({ id: z.number() })).mutation(({ input }) => deleteServiceOrder(input.id)),
  }),
  orderPhotos: router({
    list: protectedProcedure.input(z.object({ orderId: z.number() })).query(({ input }) => getOrderPhotos(input.orderId)),
    add: protectedProcedure.input(z.object({ orderId: z.number(), url: z.string(), fileKey: z.string(), caption: z.string().optional() })).mutation(({ input }) => addOrderPhoto(input)),
    delete: protectedProcedure.input(z.object({ id: z.number() })).mutation(({ input }) => deleteOrderPhoto(input.id)),
  }),
});

export type AppRouter = typeof appRouter;
