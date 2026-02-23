import os
import torch
import uvicorn
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from TTS.api import TTS
from fastapi.responses import FileResponse
import uuid

app = FastAPI()

# Device selection: Apple M1 (MPS) or CPU
device = "mps" if torch.backends.mps.is_available() else "cpu"
print(f"🚀 [XTTS Server] Starting on device: {device}")

# Initialize Model (XTTS v2)
os.environ["COQUI_TOS_AGREED"] = "1"
tts = None

def get_tts():
    global tts
    if tts is None:
        print("📥 [XTTS Server] Loading high-fidelity neural model (this may take a moment)...")
        tts = TTS("tts_models/multilingual/multi-dataset/xtts_v2").to(device)
    return tts

class SynthesisRequest(BaseModel):
    text: str
    speaker_wav: str
    language: str = "en"

@app.post("/synthesize")
async def synthesize(request: SynthesisRequest):
    try:
        model = get_tts()
        output_filename = f"output_{uuid.uuid4()}.wav"
        output_path = os.path.join("data", "output", output_filename)
        
        os.makedirs(os.path.join("data", "output"), exist_ok=True)
        
        # Determine speaker wav path
        speaker_wav = request.speaker_wav
        if not os.path.exists(speaker_wav):
            # Try absolute path or project-root data/voices
            project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
            speaker_wav = os.path.join(project_root, "data", "voices", os.path.basename(request.speaker_wav))
            
        if not os.path.exists(speaker_wav):
            raise HTTPException(status_code=404, detail=f"Speaker reference not found: {request.speaker_wav}")

        model.tts_to_file(
            text=request.text,
            speaker_wav=speaker_wav,
            language=request.language,
            file_path=output_path
        )
        
        return FileResponse(output_path, media_type="audio/wav")
    except Exception as e:
        print(f"❌ [XTTS Server] Synthesis failed: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
