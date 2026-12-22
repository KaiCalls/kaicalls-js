import os
from fastapi import FastAPI, Request, Response
from fastapi.concurrency import run_in_threadpool
from receiver import receive

app = FastAPI()


@app.post("/api/kaicalls/webhook")
async def webhook(request: Request):
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > 1048576:
            return Response(status_code=413)
        body.extend(chunk)
    status = await run_in_threadpool(
        receive, bytes(body), request.headers.get("X-KaiCalls-Signature"),
        os.getenv("KAICALLS_BUSINESS_ID"), os.getenv("KAICALLS_WEBHOOK_SECRET")
    )
    return Response(status_code=status)
