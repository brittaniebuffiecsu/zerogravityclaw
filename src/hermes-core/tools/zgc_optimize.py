import urllib.request
import json
from tools.registry import registry

def run_zgc_optimizer() -> str:
    url = "http://localhost:3333/api/optimize"
    req = urllib.request.Request(url, method="POST")
    try:
        with urllib.request.urlopen(req) as response:
            data = json.loads(response.read().decode('utf-8'))
            if data.get('ok'):
                return f"Optimization successful: {data.get('message')}"
            else:
                return f"Optimization failed: {data.get('error')}"
    except Exception as e:
        return f"Error contacting ZGC optimization API: {e}"

ZGC_OPTIMIZE_SCHEMA = {
    "name": "run_zgc_optimizer",
    "description": "Trigger the ZeroGravityClaw Mac memory and system optimizer.",
    "parameters": {
        "type": "object",
        "properties": {},
        "required": []
    }
}

registry.register(
    name="run_zgc_optimizer",
    toolset="run_zgc_optimizer",
    schema=ZGC_OPTIMIZE_SCHEMA,
    handler=lambda args, **kw: run_zgc_optimizer(),
    check_fn=lambda: True,
    emoji="🧹",
)
