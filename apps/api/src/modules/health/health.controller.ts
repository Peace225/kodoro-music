import { Controller, Get } from "@nestjs/common";

@Controller("health")
export class HealthController {

  @Get()
  getHealth() {
    return {
      status: "ok",
      service: "kodoro-api",
      apiVersion: "v1",
      timestamp: new Date().toISOString(),
    };
  }
}
