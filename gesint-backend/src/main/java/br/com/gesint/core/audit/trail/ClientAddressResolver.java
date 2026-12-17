package br.com.gesint.core.audit.trail;

import java.net.Inet4Address;
import java.net.Inet6Address;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.regex.Pattern;

import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import jakarta.servlet.http.HttpServletRequest;

/**
 * IP de origem da requisicao corrente, para trilha de auditoria e limites de tentativa.
 *
 * <p>Atras do Traefik (ou de um servidor Next nosso, que repassa o IP do visitante) o {@code X-Forwarded-For} chega
 * como "valores do cliente, ..., quem conectou no proxy". Os valores da esquerda vem do proprio cliente e podem ser
 * forjados (S10); o da direita e posto pelo nosso proxy. Por isso vale o ultimo endereco que nao e da rede interna.
 * Conexao direta de um IP publico (sem proxy) usa o proprio endereco da conexao.
 */
public final class ClientAddressResolver {

    /** So literais IPv4/IPv6: evita resolucao DNS de um cabecalho forjado. */
    private static final Pattern IP_LITERAL = Pattern.compile("^[0-9A-Fa-f:.]{2,45}$");

    private ClientAddressResolver() {}

    public static InetAddress current() {
        RequestAttributes attributes = RequestContextHolder.getRequestAttributes();
        if (!(attributes instanceof ServletRequestAttributes servletAttributes)) {
            return null;
        }
        HttpServletRequest request = servletAttributes.getRequest();
        return resolve(request.getRemoteAddr(), request.getHeader("X-Forwarded-For"));
    }

    /**
     * @param remoteAddr endereco de quem abriu a conexao com o backend
     * @param forwardedFor cabecalho {@code X-Forwarded-For}, se houver
     */
    static InetAddress resolve(String remoteAddr, String forwardedFor) {
        InetAddress remote = parse(remoteAddr);
        if (remote == null || !isInternal(remote)) {
            return remote;
        }
        if (forwardedFor == null || forwardedFor.isBlank()) {
            return remote;
        }
        String[] hops = forwardedFor.split(",");
        for (int i = hops.length - 1; i >= 0; i--) {
            InetAddress hop = parse(hops[i].trim());
            if (hop == null) {
                // Valor invalido: daqui para a esquerda nada e confiavel.
                break;
            }
            if (!isInternal(hop)) {
                return hop;
            }
        }
        return remote;
    }

    /** Endereço da conexão é da rede interna (Docker, LAN, loopback). Endereço inválido não conta. */
    public static boolean isInternalAddress(String remoteAddr) {
        InetAddress address = parse(remoteAddr);
        return address != null && isInternal(address);
    }

    static InetAddress parse(String value) {
        if (value == null || !IP_LITERAL.matcher(value).matches()) {
            return null;
        }
        try {
            return InetAddress.getByName(value);
        } catch (UnknownHostException ex) {
            return null;
        }
    }

    /** Rede interna: loopback, privada (Docker, LAN), link-local, IPv6 ULA e CGNAT. */
    static boolean isInternal(InetAddress address) {
        if (address.isLoopbackAddress()
                || address.isSiteLocalAddress()
                || address.isLinkLocalAddress()
                || address.isAnyLocalAddress()) {
            return true;
        }
        byte[] bytes = address.getAddress();
        if (address instanceof Inet6Address) {
            return (bytes[0] & 0xfe) == 0xfc;
        }
        if (address instanceof Inet4Address) {
            return (bytes[0] & 0xff) == 100 && (bytes[1] & 0xc0) == 64;
        }
        return false;
    }
}
