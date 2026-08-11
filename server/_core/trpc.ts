import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from '@shared/const';
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
});

export const router = t.router;
export const publicProcedure = t.procedure;

const requireUser = t.middleware(async opts => {
  const { ctx, next } = opts;

  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

export const protectedProcedure = t.procedure.use(requireUser);

// Requires user to be authenticated AND approved (status = 'approved')
const requireApproved = t.middleware(async opts => {
  const { ctx, next } = opts;

  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }

  if (ctx.user.status !== 'approved') {
    throw new TRPCError({ code: "FORBIDDEN", message: "Tu cuenta está pendiente de aprobación por el administrador." });
  }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

export const approvedProcedure = t.procedure.use(requireApproved);

export const adminProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || ctx.user.role !== 'admin') {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  }),
);

// Mostrador: admin + mostrador
export const mostradorProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;
    if (!ctx.user || !['admin', 'mostrador'].includes(ctx.user.role)) {
      throw new TRPCError({ code: "FORBIDDEN", message: "Acceso restringido a mostrador o admin." });
    }
    return next({ ctx: { ...ctx, user: ctx.user } });
  }),
);

// Técnico: admin + mostrador + tecnico (todos los aprobados que no sean user básico)
export const tecnicoProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;
    if (!ctx.user || !['admin', 'mostrador', 'tecnico'].includes(ctx.user.role)) {
      throw new TRPCError({ code: "FORBIDDEN", message: "Acceso restringido a técnicos." });
    }
    return next({ ctx: { ...ctx, user: ctx.user } });
  }),
);
