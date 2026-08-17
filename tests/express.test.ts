import { describe, expect, it } from 'vitest';
import { CartGenieWebhooks } from '../src/index';
import { createExpressWebhookMiddleware, type WebhookResponseLike } from '../src/express';
import { TEST_SECRET, signedEnvelope } from './helpers';

interface RecordedResponse {
  statusCode: number | null;
  body: unknown;
}

function makeResponse(): { res: WebhookResponseLike; recorded: RecordedResponse } {
  const recorded: RecordedResponse = { statusCode: null, body: null };

  const res: WebhookResponseLike = {
    status(code: number) {
      recorded.statusCode = code;

      return {
        json(body: unknown) {
          recorded.body = body;

          return body;
        },
      };
    },
  };

  return { res, recorded };
}

describe('createExpressWebhookMiddleware', () => {
  it('responds 200 and dispatches when the body is a raw Buffer', async () => {
    const cg = new CartGenieWebhooks({ secret: TEST_SECRET });
    const seen: number[] = [];

    cg.on('new_product', ({ payload }) => {
      seen.push(payload.id);
    });

    const middleware = createExpressWebhookMiddleware(cg);
    const { body, signature } = signedEnvelope('new_product', { id: 7 });
    const { res, recorded } = makeResponse();

    await middleware({ headers: { signature }, body: Buffer.from(body) }, res);

    expect(recorded.statusCode).toBe(200);
    expect(recorded.body).toEqual({ received: true });
    expect(seen).toEqual([7]);
  });

  it('accepts an array-valued signature header', async () => {
    const cg = new CartGenieWebhooks({ secret: TEST_SECRET });
    const middleware = createExpressWebhookMiddleware(cg);
    const { body, signature } = signedEnvelope('new_product', { id: 1 });
    const { res, recorded } = makeResponse();

    await middleware({ headers: { signature: [signature] }, body: Buffer.from(body) }, res);

    expect(recorded.statusCode).toBe(200);
  });

  it('responds 500 with a setup error for JSON requests whose body is not a raw Buffer', async () => {
    const cg = new CartGenieWebhooks({ secret: TEST_SECRET });
    const errors: unknown[] = [];
    const middleware = createExpressWebhookMiddleware(cg, {
      onError: (error) => {
        errors.push(error);
      },
    });
    const { body, signature } = signedEnvelope('new_product', { id: 1 });

    for (const wrongBody of [undefined, body, JSON.parse(body)]) {
      const { res, recorded } = makeResponse();

      await middleware(
        { headers: { signature, 'content-type': 'application/json' }, body: wrongBody },
        res,
      );

      expect(recorded.statusCode).toBe(500);
    }

    expect(errors).toHaveLength(3);
    expect(errors[0]).toBeInstanceOf(TypeError);
  });

  it('responds 415 without onError for non-JSON requests with no raw body', async () => {
    const cg = new CartGenieWebhooks({ secret: TEST_SECRET });
    const errors: unknown[] = [];
    const middleware = createExpressWebhookMiddleware(cg, {
      onError: (error) => {
        errors.push(error);
      },
    });
    const { res, recorded } = makeResponse();

    await middleware({ headers: { 'content-type': 'text/plain' }, body: {} }, res);

    expect(recorded.statusCode).toBe(415);
    expect(errors).toEqual([]);
  });

  it('responds 400 without onError on a signed but malformed envelope', async () => {
    const cg = new CartGenieWebhooks({ secret: TEST_SECRET });
    const errors: unknown[] = [];
    const middleware = createExpressWebhookMiddleware(cg, {
      onError: (error) => {
        errors.push(error);
      },
    });
    const { body, signature } = signedEnvelope('', {});
    const { res, recorded } = makeResponse();

    await middleware({ headers: { signature }, body: Buffer.from(body) }, res);

    expect(recorded.statusCode).toBe(400);
    expect(errors).toEqual([]);
  });

  it('accepts a capitalized Signature header key from non-Express callers', async () => {
    const cg = new CartGenieWebhooks({ secret: TEST_SECRET });
    const middleware = createExpressWebhookMiddleware(cg);
    const { body, signature } = signedEnvelope('new_product', { id: 1 });
    const { res, recorded } = makeResponse();

    await middleware({ headers: { Signature: signature }, body: Buffer.from(body) }, res);

    expect(recorded.statusCode).toBe(200);
  });

  it('invokes onProcessed with the parsed event and still responds 200 when it throws', async () => {
    const cg = new CartGenieWebhooks({ secret: TEST_SECRET });
    const processed: unknown[] = [];
    const errors: unknown[] = [];
    const middleware = createExpressWebhookMiddleware(cg, {
      onProcessed: (event) => {
        processed.push(event);
        throw new Error('observer boom');
      },
      onError: (error) => {
        errors.push(error);
      },
    });
    const { body, signature } = signedEnvelope('new_product', { id: 2 });
    const { res, recorded } = makeResponse();

    await middleware({ headers: { signature }, body: Buffer.from(body) }, res);

    expect(recorded.statusCode).toBe(200);
    expect(processed).toEqual([{ type: 'new_product', payload: { id: 2 } }]);
    expect(errors).toHaveLength(1);
  });

  it('responds 401 without onError on a bad signature', async () => {
    const cg = new CartGenieWebhooks({ secret: TEST_SECRET });
    const errors: unknown[] = [];
    const middleware = createExpressWebhookMiddleware(cg, {
      onError: (error) => {
        errors.push(error);
      },
    });
    const { body } = signedEnvelope('new_product', { id: 1 });
    const { res, recorded } = makeResponse();

    await middleware({ headers: {}, body: Buffer.from(body) }, res);

    expect(recorded.statusCode).toBe(401);
    expect(errors).toEqual([]);
  });

  it('responds 500 when a registered handler throws', async () => {
    const cg = new CartGenieWebhooks({ secret: TEST_SECRET });

    cg.on('new_product', () => {
      throw new Error('boom');
    });

    const errors: unknown[] = [];
    const middleware = createExpressWebhookMiddleware(cg, {
      onError: (error) => {
        errors.push(error);
      },
    });
    const { body, signature } = signedEnvelope('new_product', { id: 1 });
    const { res, recorded } = makeResponse();

    await middleware({ headers: { signature }, body: Buffer.from(body) }, res);

    expect(recorded.statusCode).toBe(500);
    expect(errors).toHaveLength(1);
  });
});
