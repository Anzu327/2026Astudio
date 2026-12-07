#!/bin/bash
set -e
cd "$(dirname "$0")"

py="$(command -v python3 || true)"
if [[ -n "$py" && -f "scripts/launch_full_edition.py" ]] && { [[ "$py" != "/usr/bin/python3" ]] || xcode-select -p >/dev/null 2>&1; }; then
    exec "$py" -B scripts/launch_full_edition.py "$@"
fi

exec /usr/bin/ruby - "$@" <<'RUBY'
require 'digest'
require 'net/http'
require 'webrick'

root = File.realpath(Dir.pwd)
client = File.join(root, 'dist', 'client')
abort '找不到 CARAPACE 的正式构建。请将启动文件放回项目文件夹，并保留 dist/client。' unless File.file?(File.join(client, 'index.html'))

host = '127.0.0.1'
port = 43_983
url = "http://#{host}:#{port}/"
status_path = '/__carapace_launcher'
identifier = Digest::SHA256.hexdigest(root)

begin
  server = WEBrick::HTTPServer.new(
    BindAddress: host,
    Port: port,
    DocumentRoot: client,
    AccessLog: [],
    Logger: WEBrick::Log.new($stderr, WEBrick::Log::WARN)
  )
rescue Errno::EADDRINUSE
  running = begin
    request = Net::HTTP.new(host, port, nil)
    request.open_timeout = request.read_timeout = 1
    response = request.get(status_path)
    response.code == '200' && response.body == identifier
  rescue SystemCallError, IOError, Timeout::Error
    false
  end
  abort "端口 #{port} 已被另一个程序占用。" unless running
  system('/usr/bin/open', url) unless ARGV.include?('--no-browser')
  exit
end

server.mount_proc(status_path) do |_request, response|
  response['Content-Type'] = 'text/plain'
  response['Cache-Control'] = 'no-store'
  response.body = identifier
end

trap('INT') { server.shutdown }
trap('TERM') { server.shutdown }
puts "CARAPACE 完整版 · #{url}"
puts '阅读期间请保留此窗口。按 Control-C 可停止。'
$stdout.flush
unless ARGV.include?('--no-browser') || system('/usr/bin/open', url)
  warn "浏览器未自动打开。请访问 #{url}"
end
server.start
RUBY
