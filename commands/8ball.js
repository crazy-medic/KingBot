module.exports = {
  name: '8ball',
  description: 'Answers the question with pass or not pass.',
  execute(message, args) {
    // Works with any prefix length (args[0] is "8ball")
    const ballMessage = args.slice(1).join(" ").trim();

    if (!ballMessage) {
      return message.reply("Please ask a question after the command!");
    }

    const responses = [
      `The 8ball says that "${ballMessage}" will come to pass!`,
      `The 8ball says that "${ballMessage}" will not come to pass!`
    ];

    const randIndex = Math.floor(Math.random() * responses.length);
    message.reply(responses[randIndex]);
  }
};
