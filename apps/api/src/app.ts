import { acesso } from "./acesso";
import { operacional } from "./segredos";
import "reflect-metadata";
import {
  ArgumentsHost,
  Catch,
  Controller,
  ExceptionFilter,
  Get,
  Header,
  HttpException,
  Module,
  ServiceUnavailableException,
} from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import {
  ApiOkResponse,
  ApiServiceUnavailableResponse,
  DocumentBuilder,
  SwaggerModule,
} from "@nestjs/swagger";
import { Pool } from "pg";
import { fuso } from "./config";

@Catch()
class PublicErrors implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const status = error instanceof HttpException ? error.getStatus() : 500;
    const message =
      status === 503
        ? "Banco indisponível."
        : status === 404
          ? "Rota inexistente."
          : "Falha na solicitação.";
    host.switchToHttp().getResponse().status(status).json({ message });
  }
}

export async function createApp(test = false) {
  const timezone = fuso();
  const { database, key } = operacional(test);
  const pool = new Pool(database);
  pool.on("error", () => console.error("Conexão ociosa interrompida."));

  @Controller("api")
  class HealthController {
    @Get("health")
    @Header("Cache-Control", "no-store")
    @ApiOkResponse({
      schema: {
        type: "object",
        required: ["status", "timezone"],
        properties: {
          status: { type: "string", enum: ["ok"] },
          timezone: { type: "string" },
        },
      },
    })
    @ApiServiceUnavailableResponse({
      schema: { type: "object", properties: { message: { type: "string" } } },
    })
    async health() {
      try {
        const result = await pool.query(
          "SELECT unica FROM instalacao WHERE unica",
        );
        if (result.rowCount === 1) return { status: "ok", timezone: timezone };
      } catch {
        throw new ServiceUnavailableException();
      }
      throw new ServiceUnavailableException();
    }
    onModuleDestroy() {
      return pool.end();
    }
  }

  @Module({ controllers: [HealthController, acesso(pool, key)] })
  class AppModule {}
  const app = await NestFactory.create(AppModule, {
    logger: false,
    abortOnError: false,
  });
  app.getHttpAdapter().getInstance().disable("x-powered-by");
  app.use(
    (_req: unknown, res: import("express").Response, next: () => void) => {
      res.set({
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
        "Referrer-Policy": "no-referrer",
      });
      next();
    },
  );
  app.useGlobalFilters(new PublicErrors());
  const spec = new DocumentBuilder()
    .setTitle("Essencial")
    .addCookieAuth("__Host-essencial", undefined, "__Host-essencial")
    .setVersion("0.2")
    .build();
  SwaggerModule.setup(
    "api/docs",
    app,
    SwaggerModule.createDocument(app, spec),
    { ui: false, jsonDocumentUrl: "api/openapi.json" },
  );
  return app;
}
