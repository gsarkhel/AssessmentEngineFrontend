const fs = require('fs');
const path = require('path');

const logDir = path.join(process.cwd(), 'logs');

function viewLogs(options = {}) {
  const { 
    level = 'all', 
    date = 'today', 
    lines = 50, 
    follow = false,
    search = null 
  } = options;

  if (!fs.existsSync(logDir)) {
    console.log('No logs directory found. Logs will be created when the application runs.');
    return;
  }

  const files = fs.readdirSync(logDir);
  
  if (files.length === 0) {
    console.log('No log files found.');
    return;
  }

  let targetFiles = files;

  // Filter by level
  if (level !== 'all') {
    targetFiles = files.filter(file => file.startsWith(`${level}-`));
  }

  // Filter by date
  if (date === 'today') {
    const today = new Date().toISOString().split('T')[0];
    targetFiles = targetFiles.filter(file => file.includes(today));
  } else if (date !== 'all') {
    targetFiles = targetFiles.filter(file => file.includes(date));
  }

  if (targetFiles.length === 0) {
    console.log(`No log files found for level: ${level}, date: ${date}`);
    return;
  }

  console.log(`\n📋 Viewing logs for level: ${level}, date: ${date}`);
  console.log(`Found ${targetFiles.length} log file(s):\n`);

  targetFiles.forEach(file => {
    const filePath = path.join(logDir, file);
    const stats = fs.statSync(filePath);
    const fileSize = (stats.size / 1024).toFixed(2);
    
    console.log(`📄 ${file} (${fileSize} KB)`);
    
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      const lines = content.split('\n').filter(line => line.trim());
      
      if (search) {
        const filteredLines = lines.filter(line => 
          line.toLowerCase().includes(search.toLowerCase())
        );
        console.log(`   Found ${filteredLines.length} lines matching "${search}":`);
        filteredLines.slice(-50).forEach(line => {
          console.log(`   ${line}`);
        });
      } else {
        console.log(`   Last ${Math.min(20, lines.length)} lines:`);
        lines.slice(-20).forEach(line => {
          console.log(`   ${line}`);
        });
      }
    } catch (error) {
      console.log(`   Error reading file: ${error.message}`);
    }
    
    console.log('');
  });
}

// Command line interface
if (require.main === module) {
  const args = process.argv.slice(2);
  const options = {};
  
  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--level':
      case '-l':
        options.level = args[++i];
        break;
      case '--date':
      case '-d':
        options.date = args[++i];
        break;
      case '--lines':
      case '-n':
        options.lines = parseInt(args[++i]);
        break;
      case '--search':
      case '-s':
        options.search = args[++i];
        break;
      case '--help':
      case '-h':
        console.log(`
Usage: node scripts/view-logs.js [options]

Options:
  -l, --level <level>    Filter by log level (auth, session, error, warn, info, debug, all)
  -d, --date <date>      Filter by date (YYYY-MM-DD, today, all)
  -n, --lines <number>   Number of lines to show (default: 50)
  -s, --search <text>    Search for text in logs
  -h, --help            Show this help message

Examples:
  node scripts/view-logs.js --level auth --date today
  node scripts/view-logs.js --search "token refresh"
  node scripts/view-logs.js --level session --lines 100
        `);
        process.exit(0);
    }
  }
  
  viewLogs(options);
}

module.exports = { viewLogs }; 