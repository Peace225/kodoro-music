import { z } from "zod";

export const songValidationSchema = z.object({
  title: z.string().min(1, "Le titre est requis"),
  price: z.number().min(0, "Le prix doit être positif"),
});