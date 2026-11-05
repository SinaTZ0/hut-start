import { base } from "#/orpc/implementer.server";
import { requireRoleMiddleware } from "#/orpc/middleware/auth/auth.middleware";
import { provideDbMiddleware } from "#/orpc/middleware/db/db.middleware";
import { addSlide, listSlides, moveSlide, removeSlide, searchCandidates } from "#/orpc/hero-slide/service";
import { m } from "#/paraglide/messages";

/*===== Errors =====*/
const NO_FIELDS = { errors: [], fields: {} };

/*===== Read =====*/
export const listHeroSlidesProcedure = base.heroSlide.list
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(({ context }) => listSlides({ db: context.db }));

export const searchHeroCandidatesProcedure = base.heroSlide.search
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(({ context, input }) => searchCandidates({ db: context.db, q: input.q }));

/*===== Changes =====*/
export const addHeroSlideProcedure = base.heroSlide.add
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await addSlide({ db: context.db, userId: context.user.id, ...input });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "already") {
      throw errors.CONFLICT({ data: { errors: [m.hero_admin_error_already()], fields: {} } });
    }
    if (result.kind === "not-its-photo") {
      throw errors.INVALID_INPUT({ data: { errors: [m.hero_admin_error_photo()], fields: {} } });
    }
    if (result.kind === "full") {
      throw errors.INVALID_INPUT({ data: { errors: [m.hero_admin_full()], fields: {} } });
    }
  });

export const moveHeroSlideProcedure = base.heroSlide.move
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await moveSlide({ db: context.db, userId: context.user.id, ...input });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
  });

export const removeHeroSlideProcedure = base.heroSlide.remove
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await removeSlide({ db: context.db, userId: context.user.id, id: input.id });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
  });
