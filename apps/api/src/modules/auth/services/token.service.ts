import { Injectable } from "@nestjs/common";

import {
  randomBytes,
  createHash
} from "node:crypto";

@Injectable()
export class TokenService {
  generate(): {
    token: string;
    hash: string;
  } {
    const token = randomBytes(32).toString("hex");

    return {
      token,
      hash: this.hash(token)
    };
  }

  hash(token: string): string {
    return createHash("sha256")
      .update(token, "utf8")
      .digest("hex");
  }
}
