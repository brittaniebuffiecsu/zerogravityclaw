import { bot } from "../src/bot.js";
import { synthesizeSpeech } from "../src/speech.js";
import { sendEmail } from "../src/channels/email.js";
import { config } from "../src/config.js";
import { loadSettings } from "../src/dashboard/settings.js";
import * as fs from "fs";
import * as path from "path";

async function verifyTelegram() {
    console.log("🔹 [Telegram] Verifying bot token...");
    try {
        const botInfo = await bot.api.getMe();
        console.log(`✅ Success! Bot is online as @${botInfo.username} (${botInfo.first_name})`);
        return true;
    } catch (err: any) {
        console.error(`❌ Telegram failed: ${err.message}`);
        return false;
    }
}

async function verifyEmail() {
    console.log("\n🔹 [Email] Verifying SMTP configuration...");
    const result = await sendEmail({
        to: "brittaniebuffie@gmail.com", // Assuming this is the user's email based on the path
        subject: "Tiffanie Communication Test",
        body: "Hey bestie! This is a test to make sure I can reach you via email. If you're reading this, we're golden! 💌"
    });
    
    if (result.includes("✅")) {
        console.log("✅ Email sent successfully.");
        return true;
    } else {
        console.error(result);
        return false;
    }
}

async function verifyVoice() {
    console.log("\n🔹 [Voice] Verifying TTS synthesis...");
    try {
        const buffer = await synthesizeSpeech("Communication test successful. I can talk, bestie!");
        const testPath = path.join(process.cwd(), "data", "test_speech.mp3");
        if (!fs.existsSync(path.join(process.cwd(), "data"))) {
            fs.mkdirSync(path.join(process.cwd(), "data"), { recursive: true });
        }
        fs.writeFileSync(testPath, buffer);
        console.log(`✅ Voice synthesized and saved to ${testPath} (${buffer.length} bytes)`);
        return true;
    } catch (err: any) {
        console.error(`❌ Voice failed: ${err.message}`);
        return false;
    }
}

async function runAllTests() {
    console.log("🚀 Starting Tiffanie Communication Verification Suite...");
    loadSettings();
    
    const tg = await verifyTelegram();
    const em = await verifyEmail();
    const vox = await verifyVoice();
    
    console.log("\n--- Verification Summary ---");
    console.log(`Telegram: ${tg ? "✅" : "❌"}`);
    console.log(`Email:    ${em ? "✅" : "❌"}`);
    console.log(`Voice:    ${vox ? "✅" : "❌"}`);
    
    if (tg && em && vox) {
        console.log("\n🌟 Everything is looking perfect, bestie! I'm fully connected.");
    } else {
        console.log("\n⚠️ Some systems need attention. Check the logs above.");
    }
    
    process.exit(0);
}

runAllTests();
