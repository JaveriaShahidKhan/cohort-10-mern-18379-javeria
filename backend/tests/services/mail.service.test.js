const { expect } = require("chai");

const mailService = require("../../src/services/mail.service");

describe("mail.service buildResetMessage", () => {
  const resetUrl = "http://169.58.108.61:9200/reset-password?token=abc123";

  it("puts the reset link and expiry in both the text and html parts", () => {
    const message = mailService.buildResetMessage({
      to: "ali@example.com",
      name: "Ali Khan",
      resetUrl,
      expiresInMinutes: 30,
    });

    expect(message.to).to.equal("ali@example.com");
    expect(message.subject).to.equal("Reset your Notemind password");
    expect(message.text).to.contain("Notemind");
    expect(message.text).to.contain(resetUrl);
    expect(message.text).to.contain("30 minutes");
    expect(message.html).to.contain(`href="${resetUrl}"`);
    expect(message.html).to.contain('alt="Notemind"');
    expect(message.html).to.contain("/email-logo.png");
  });

  it("escapes the name so a crafted name cannot inject html", () => {
    const message = mailService.buildResetMessage({
      to: "ali@example.com",
      name: "<img src=x onerror=alert(1)>",
      resetUrl,
      expiresInMinutes: 30,
    });

    expect(message.html).to.not.contain("<img src=x onerror=alert(1)>");
    expect(message.html).to.contain("&lt;img src=x onerror=alert(1)&gt;");
  });
});
