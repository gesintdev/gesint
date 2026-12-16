package br.com.gesint.admin.modules.address.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import br.com.gesint.admin.modules.address.dto.CnpjLookupDto;
import br.com.gesint.admin.modules.address.dto.PostalCodeAddressDto;
import br.com.gesint.admin.modules.address.service.AddressLookupService;
import br.com.gesint.admin.modules.address.service.CnpjLookupService;

@RestController
@RequestMapping("/api/v1/addresses")
public class AddressLookupController {

    private final AddressLookupService service;
    private final CnpjLookupService cnpjLookupService;

    public AddressLookupController(AddressLookupService service, CnpjLookupService cnpjLookupService) {
        this.service = service;
        this.cnpjLookupService = cnpjLookupService;
    }

    @GetMapping("/postal-code/{postalCode}")
    public PostalCodeAddressDto findByPostalCode(@PathVariable String postalCode) {
        return service.findByPostalCode(postalCode);
    }

    @GetMapping("/cnpj/{cnpj}")
    public CnpjLookupDto findByCnpj(@PathVariable String cnpj) {
        return cnpjLookupService.findByCnpj(cnpj);
    }
}
