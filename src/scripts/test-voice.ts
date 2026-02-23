import fs from 'fs';
import path from 'path';

async function testVoice() {
  const text = "Greetings. I am Zero Gravity Claw. Your neural connection is stable.";
  const speakerWav = "soulful_seed.mp3";
  
  console.log("🎙️ Testing Local XTTS Synthesis...");
  console.log(`Text: "${text}"`);
  console.log(`Speaker: ${speakerWav}`);

  try {
    const response = await fetch("http://localhost:8000/synthesize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        speaker_wav: speakerWav,
        language: "en"
      })
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`Server Error: ${response.status} - ${err}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    
    const outputPath = path.join(process.cwd(), "test_output.wav");
    fs.writeFileSync(outputPath, buffer);
    
    console.log(`✅ Success! Generated ${buffer.byteLength} bytes.`);
    console.log(`Saved to: ${outputPath}`);
  } catch (err: any) {
    console.error("❌ Test Failed:", err.message);
  }
}

testVoice();
